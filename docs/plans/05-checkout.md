# P5 — Checkout + Orders + Tracking + Reviews

**Goal:** Build the checkout form (react-hook-form + zod + shadcn Form), the Orders API (with server-side price re-fetch, stock-safe transaction, delivery-fee + estimated-delivery computation, rate limiting), order success page, order tracking, my-orders lookup by phone, payment retry page, and post-delivery book reviews. End-to-end guest purchase with eSewa/Khalti/Bank Transfer/COD.

> **Depends on:** P3 (Books API + listing + detail), P4 (server-side cart via TanStack Query + `cart_id` cookie). Payment gateway redirect/verify wiring is detailed in **`05b-payments.md`** — this doc covers the order lifecycle surface that calls into it.

## Tasks

### 1. Data model assumptions

This phase relies on the expanded Prisma schema (see `02-data-layer.md` + amendments recorded here). The relevant fields added/used by P5:

```prisma
model Order {
  id               String        @id @default(cuid())
  customerName     String
  phone            String
  address          String
  cityArea         String
  deliveryOption   DeliveryOption
  deliveryFee      Int
  subtotal         Int
  total            Int
  paymentOption    PaymentOption
  paymentStatus    PaymentStatus @default(UNPAID)
  status           OrderStatus   @default(PENDING)
  transactionRef   String?
  estimatedDelivery DateTime?
  items            OrderItem[]
  reviews          Review[]
  createdAt        DateTime      @default(now())
  updatedAt        DateTime      @updatedAt
}

model OrderItem {
  id        String   @id @default(cuid())
  orderId   String
  order     Order    @relation(fields: [orderId], references: [id], onDelete: Cascade)
  bookId    String
  book      Book     @relation(fields: [bookId], references: [id])
  title     String
  price     Int
  originalPrice Int
  quantity  Int
}

model Review {
  id        String   @id @default(cuid())
  orderId   String
  order     Order    @relation(fields: [orderId], references: [id])
  bookId    String
  book      Book     @relation(fields: [bookId], references: [id])
  rating    Float
  text      String?
  hidden    Boolean  @default(false)
  createdAt DateTime @default(now())
  @@unique([orderId, bookId])
}

enum PaymentOption  { ESEWA KHALTI BANK_TRANSFER COD }
enum PaymentStatus  { UNPAID PAID }
enum DeliveryOption { KATHMANDU_VALLEY PICKUP_LATER }
enum OrderStatus    { PENDING CONFIRMED OUT_FOR_DELIVERY DELIVERED CANCELLED }
```

`Book` carries `ratingSum Float @default(0)` and `ratingCount Int @default(0)` as a denormalized cache, updated inside the review-create transaction (see `02-data-layer.md`).

### 2. Zod schema — `lib/validations/order.ts`

```ts
import { z } from "zod"

export const VALLEY_AREAS = [
  "KATHMANDU",
  "LALITPUR",
  "BHAKTAPUR",
  "KIRTIPUR",
  "MADHYAPUR_THIMI",
  "BUDHANILKANTHA",
] as const

export const valleyAreaSchema = z.enum(VALLEY_AREAS)

export const orderItemInputSchema = z.object({
  bookId: z.string().min(1),
  quantity: z.number().int().min(1).max(99),
})

export const orderCreateSchema = z.object({
  customerName: z.string().trim().min(2, "Enter your full name"),
  phone: z.string().regex(/^9[6-8]\d{8}$/, "Enter a valid Nepal mobile number (e.g. 9801234567)"),
  address: z.string().trim().min(5, "Enter your full street address"),
  cityArea: valleyAreaSchema,
  deliveryOption: z.enum(["KATHMANDU_VALLEY", "PICKUP_LATER"]),
  paymentOption: z.enum(["ESEWA", "KHALTI", "BANK_TRANSFER", "COD"]),
  items: z.array(orderItemInputSchema).min(1, "Your cart is empty"),
})

export const reviewCreateSchema = z.object({
  bookId: z.string().min(1),
  rating: z.number().min(0.5).max(5).step(0.5),
  text: z.string().trim().max(1000).optional(),
})

export type OrderCreateInput = z.infer<typeof orderCreateSchema>
export type ReviewCreateInput = z.infer<typeof reviewCreateSchema>
```

Phone regex matches Nepal mobile prefixes 96/97/98. Out-of-valley users cannot select valley delivery (enforced client-side and re-checked server-side via `PICKUP_LATER` fallback — see §6).

### 3. Delivery fee + estimated delivery — `lib/orders/delivery.ts`

```ts
import { VALLEY_AREAS } from "@/lib/validations/order"

export const FREE_DELIVERY_THRESHOLD = 2000
export const VALLEY_DELIVERY_FEE = 100

export function computeDeliveryFee(
  cityArea: string,
  deliveryOption: string,
  subtotal: number,
): number {
  if (deliveryOption === "PICKUP_LATER") return 0
  if (subtotal >= FREE_DELIVERY_THRESHOLD) return 0
  if ((VALLEY_AREAS as readonly string[]).includes(cityArea)) return VALLEY_DELIVERY_FEE
  return 0
}

export function computeEstimatedDelivery(createdAt: Date): Date {
  let added = 0
  const d = new Date(createdAt)
  while (added < 3) {
    d.setDate(d.getDate() + 1)
    const day = d.getDay()
    if (day !== 0 && day !== 6) added++
  }
  return d
}

export function isDeliverable(cityArea: string): boolean {
  return (VALLEY_AREAS as readonly string[]).includes(cityArea)
}
```

Estimated delivery = `createdAt` + 2–3 business days, skipping Saturday (0) and Sunday (6). Stored on the order as `estimatedDelivery` at creation time.

### 4. Rate limiting — `lib/rate-limit.ts`

In-memory per-IP limiter for `POST /api/orders` (5 requests/min). No external store needed for MVP.

```ts
type Bucket = { count: number; resetAt: number }
const buckets = new Map<string, Bucket>()
const WINDOW_MS = 60_000
const MAX = 5

export function rateLimit(ip: string): { ok: boolean; remaining: number; resetAt: number } {
  const now = Date.now()
  const b = buckets.get(ip)
  if (!b || now > b.resetAt) {
    const resetAt = now + WINDOW_MS
    buckets.set(ip, { count: 1, resetAt })
    return { ok: true, remaining: MAX - 1, resetAt }
  }
  b.count++
  return { ok: b.count <= MAX, remaining: Math.max(0, MAX - b.count), resetAt }
}

export function clientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for")
  if (fwd) return fwd.split(",")[0]!.trim()
  const real = request.headers.get("x-real-ip")
  if (real) return real.trim()
  return "127.0.0.1"
}
```

> Note: in-memory limiter resets on server restart and does not sync across instances. Acceptable for a single-instance MVP. Document as a known limitation.

### 5. Orders API

#### `app/api/orders/route.ts` — `POST` create + `GET` by phone

```ts
import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { orderCreateSchema } from "@/lib/validations/order"
import { computeDeliveryFee, computeEstimatedDelivery } from "@/lib/orders/delivery"
import { rateLimit, clientIp } from "@/lib/rate-limit"

export async function POST(request: NextRequest) {
  const ip = clientIp(request)
  const limit = rateLimit(ip)
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many orders. Please wait a minute and try again." },
      { status: 429, headers: { "retry-after": String(Math.ceil((limit.resetAt - Date.now()) / 1000)) } },
    )
  }

  const body = await request.json().catch(() => null)
  const parsed = orderCreateSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", issues: parsed.error.flatten() }, { status: 400 })
  }
  const input = parsed.data

  const deliveryOption =
    input.deliveryOption === "KATHMANDU_VALLEY"
      ? "KATHMANDU_VALLEY"
      : "PICKUP_LATER"

  return prisma.$transaction(async (tx) => {
    const books = await tx.book.findMany({
      where: { id: { in: input.items.map((i) => i.bookId) }, deletedAt: null },
    })
    if (books.length !== input.items.length) {
      return NextResponse.json({ error: "Some books are no longer available." }, { status: 409 })
    }

    let subtotal = 0
    const lineItems: {
      bookId: string
      title: string
      price: number
      originalPrice: number
      quantity: number
    }[] = []

    for (const item of input.items) {
      const book = books.find((b) => b.id === item.bookId)!
      const result = await tx.$executeRaw`
        UPDATE Book SET stock = stock - ${item.quantity}
        WHERE id = ${book.id} AND stock >= ${item.quantity} AND deletedAt IS NULL
      `
      if (result === 0) {
        return NextResponse.json(
          { error: "Just sold out", bookId: book.id, title: book.title },
          { status: 409 },
        )
      }
      subtotal += book.price * item.quantity
      lineItems.push({
        bookId: book.id,
        title: book.title,
        price: book.price,
        originalPrice: book.originalPrice,
        quantity: item.quantity,
      })
    }

    const deliveryFee = computeDeliveryFee(input.cityArea, deliveryOption, subtotal)
    const total = subtotal + deliveryFee
    const estimatedDelivery = computeEstimatedDelivery(new Date())

    const order = await tx.order.create({
      data: {
        customerName: input.customerName,
        phone: input.phone,
        address: input.address,
        cityArea: input.cityArea,
        deliveryOption,
        deliveryFee,
        subtotal,
        total,
        paymentOption: input.paymentOption,
        paymentStatus: "UNPAID",
        status: "PENDING",
        estimatedDelivery,
        items: { create: lineItems },
      },
      include: { items: true },
    })

    return NextResponse.json({ order }, { status: 201 })
  })
}

export async function GET(request: NextRequest) {
  const phone = request.nextUrl.searchParams.get("phone")
  if (!phone) {
    return NextResponse.json({ error: "phone query param required" }, { status: 400 })
  }
  const orders = await prisma.order.findMany({
    where: { phone },
    include: { items: true },
    orderBy: { createdAt: "desc" },
    take: 50,
  })
  return NextResponse.json({ orders })
}
```

Key safety points:
- **Server re-fetches prices** — `book.price` is read from the DB; client-sent prices are ignored.
- **Stock decrement** uses `UPDATE ... WHERE stock >= n` inside `$transaction`. If 0 rows affected → `409 "Just sold out"` with the offending `bookId` so the client can remove it from the cart + toast.
- **Auto-cancel seed:** order is `PENDING` + `UNPAID` at creation. Gateway redirect happens after this response (see §9 + `05b-payments.md`).
- Cart clearing is a client concern (TanStack Query invalidation) after a `2xx`.

#### `app/api/orders/[id]/route.ts` — `GET` tracking

Public read (the order `id` is the receipt/tracking token). Also runs the auto-cancel check for stale unpaid orders.

```ts
import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { maybeAutoCancel } from "@/lib/orders/auto-cancel"

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  await maybeAutoCancel(id)
  const order = await prisma.order.findUnique({
    where: { id },
    include: { items: true, reviews: true },
  })
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 })
  return NextResponse.json({ order })
}
```

#### `lib/orders/auto-cancel.ts`

```ts
import { prisma } from "@/lib/prisma"

const AUTO_CANCEL_MS = 30 * 60 * 1000

export async function maybeAutoCancel(orderId: string): Promise<void> {
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: { items: true } })
  if (!order) return
  if (order.status !== "PENDING" || order.paymentStatus === "PAID") return
  if (order.paymentOption === "COD" || order.paymentOption === "BANK_TRANSFER") return
  if (Date.now() - order.createdAt.getTime() < AUTO_CANCEL_MS) return
  await prisma.$transaction(async (tx) => {
    for (const item of order.items) {
      await tx.book.update({ where: { id: item.bookId }, data: { stock: { increment: item.quantity } } })
    }
    await tx.order.update({ where: { id: orderId }, data: { status: "CANCELLED" } })
  })
}
```

Auto-cancel applies only to unpaid **non-COD, non-Bank Transfer** orders (eSewa/Khalti) after 30 min. Checked on order read; a cron/interval can also call this for all pending orders.

#### `app/api/orders/[id]/reviews/route.ts` — `POST` create review

```ts
import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { reviewCreateSchema } from "@/lib/validations/order"

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: orderId } = await params
  const body = await request.json().catch(() => null)
  const parsed = reviewCreateSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid review", issues: parsed.error.flatten() }, { status: 400 })
  }
  const { bookId, rating, text } = parsed.data

  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { items: true, reviews: true },
    })
    if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 })
    if (order.status !== "DELIVERED") {
      return NextResponse.json({ error: "You can review only after delivery" }, { status: 403 })
    }
    const hasBook = order.items.some((i) => i.bookId === bookId)
    if (!hasBook) return NextResponse.json({ error: "Book not part of this order" }, { status: 400 })
    const already = order.reviews.some((r) => r.bookId === bookId)
    if (already) return NextResponse.json({ error: "Already reviewed" }, { status: 409 })

    const review = await tx.review.create({ data: { orderId, bookId, rating, text } })
    await tx.book.update({
      where: { id: bookId },
      data: { ratingSum: { increment: rating }, ratingCount: { increment: 1 } },
    })
    return NextResponse.json({ review }, { status: 201 })
  })
}
```

Validates: order is `DELIVERED`, book belongs to order, `@@unique([orderId, bookId])` (one review per book per order). Updates `Book.ratingSum` / `ratingCount` atomically. Reviews are public immediately; admin can hide (P7).

#### `app/api/orders/[id]/pay/route.ts` — `POST` retry payment

Re-initiates the gateway for an `UNPAID` order. Delegates to the payment helpers in `05b-payments.md`.

```ts
import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { initiateKhalti } from "@/lib/payments/khalti"
import { initiateEsewa } from "@/lib/payments/esewa"

export async function POST(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const order = await prisma.order.findUnique({ where: { id }, include: { items: true } })
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 })
  if (order.paymentStatus === "PAID") {
    return NextResponse.json({ error: "Order already paid" }, { status: 400 })
  }
  if (order.status === "CANCELLED") {
    return NextResponse.json({ error: "Order was cancelled" }, { status: 400 })
  }
  if (order.paymentOption === "KHALTI") {
    const { paymentUrl } = await initiateKhalti(order)
    return NextResponse.json({ paymentUrl })
  }
  if (order.paymentOption === "ESEWA") {
    const { paymentUrl } = await initiateEsewa(order)
    return NextResponse.json({ paymentUrl })
  }
  return NextResponse.json({ error: "This payment method has no retry flow" }, { status: 400 })
}
```

### 6. Checkout page — `app/(shop)/checkout/page.tsx`

Two-column layout. Left = delivery form; right = sticky order summary. Uses RHF + zod + shadcn `Form`.

```tsx
"use client"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { motion, AnimatePresence } from "motion/react"
import { useState } from "react"
import { orderCreateSchema, VALLEY_AREAS, type OrderCreateInput } from "@/lib/validations/order"
import { useCart } from "@/hooks/use-cart"
import { useCreateOrder } from "@/hooks/use-orders"
import { useGatewayRedirect } from "@/hooks/use-gateway-redirect"
import { Price } from "@/components/price"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Button } from "@/components/ui/button"
import { toast } from "sonner"

const PAYMENT_OPTIONS = [
  { value: "ESEWA", label: "eSewa" },
  { value: "KHALTI", label: "Khalti" },
  { value: "BANK_TRANSFER", label: "Bank Transfer" },
  { value: "COD", label: "Cash on Delivery" },
] as const
```

Behavior:
- Reads cart from `useCart()` (server-side cart via TanStack Query, keyed by `cart_id` cookie — see P4). If empty → redirect `/books` with toast.
- `cityArea` dropdown = valley areas only. A "My area is outside the valley" toggle switches `deliveryOption` to `PICKUP_LATER` (auto-selected + disables valley delivery).
- `deliveryOption` radio: **Kathmandu Valley** / **Pickup later**. Pickup auto-selected when user declares out-of-valley.
- `paymentOption` radio: eSewa / Khalti / Bank Transfer / COD (each with its icon via hugeicons-react).
- Order summary (sticky): line items, `subtotal`, `deliveryFee` (computed client-side from `computeDeliveryFee` for preview, re-computed server-side authoritatively), `total` via `<Price>`.
- Submit → `useCreateOrder().mutate(input)`:
  - On `201`: invalidate cart query, clear cart cookie/server cart.
    - COD / BANK_TRANSFER → router.push(`/orders/${order.id}`) (success view).
    - ESEWA / KHALTI → `useGatewayRedirect()` POSTs `/api/orders/[id]/pay` and `window.location = paymentUrl`.
  - On `409` with `bookId`: remove that item from cart, toast "Just sold out: <title>", keep form values.
  - On `429`: toast rate-limit message.
- `motion` step transition from form → success block (AnimatePresence).

### 7. Order success page — `app/(shop)/orders/[id]/page.tsx`

```tsx
"use client"
import { useOrder } from "@/hooks/use-orders"
import { useParams, useRouter } from "next/navigation"
import { motion } from "motion/react"
import { StatusTracker } from "@/components/status-tracker"
import { Price } from "@/components/price"
import { ReviewForm } from "@/components/review-form"
```

Sections:
1. **Success hero** — motion checkmark pop (`scale: 0 → 1`, spring), "Order placed!", order id, "Estimated delivery: Wed, Jul 2" (formatted from `order.estimatedDelivery`).
2. **Status tracker** — vertical stepper: Pending → Confirmed → Out for Delivery → Delivered (current highlighted). Cancelled shows a terminal cancelled state.
3. **Items table** — title, qty, price, line total.
4. **Delivery address** — name, phone, street, cityArea, delivery option.
5. **Payment + delivery options** — payment option (with status badge PAID/UNPAID), delivery fee, subtotal, total.
6. **Rate your books** — only if `status === "DELIVERED"`. One `ReviewForm` per item not yet reviewed (half-star input 0.5–5.0 + optional text + submit → `useCreateReview(orderId)`).
7. **"Track another order"** link → `/track-order`.

### 8. `/track-order` page — `app/(shop)/track-order/page.tsx`

Enter order id + phone → `GET /api/orders/[id]` (optionally verify phone matches) → `router.push('/orders/' + id)`. Simple form with RHF + zod (orderId min 1, phone regex). Toast on not found.

### 9. `/my-orders` page — `app/(shop)/my-orders/page.tsx`

Enter phone → `useOrdersByPhone(phone)` (`GET /api/orders?phone=...`) → list orders: status badge, total, date, estimated delivery, link to `/orders/[id]`. Empty state: "No orders found for this number."

### 10. `/orders/[id]/pay` page — `app/(shop)/orders/[id]/pay/page.tsx`

Retry payment for `UNPAID` orders. Shows order summary + "Pay now" button → `POST /api/orders/[id]/pay` → redirect to returned `paymentUrl`. If `paymentOption` is COD/Bank Transfer → info message (no online retry; for Bank Transfer show store bank details from `05b-payments.md`). If already `PAID`/`CANCELLED` → redirect to order page.

### 11. TanStack Query hooks — `hooks/use-orders.ts`

```ts
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { Order, Review } from "@prisma/client"

export function useCreateOrder() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: OrderCreateInput) => {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      })
      const data = await res.json()
      if (!res.ok) throw { status: res.status, ...data }
      return data as { order: Order & { items: unknown[] } }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["cart"] })
    },
  })
}

export function useOrder(id: string) {
  return useQuery({
    queryKey: ["order", id],
    queryFn: async () => {
      const res = await fetch(`/api/orders/${id}`)
      if (!res.ok) throw new Error("Order not found")
      return (await res.json()).order as Order & { items: unknown[]; reviews: Review[] }
    },
    enabled: !!id,
    staleTime: 30_000,
    refetchInterval: 30_000,
  })
}

export function useOrdersByPhone(phone: string) {
  return useQuery({
    queryKey: ["orders", phone],
    queryFn: async () => {
      const res = await fetch(`/api/orders?phone=${encodeURIComponent(phone)}`)
      if (!res.ok) throw new Error("Failed to load orders")
      return (await res.json()).orders as (Order & { items: unknown[] })[]
    },
    enabled: !!phone,
    staleTime: 30_000,
  })
}

export function useCreateReview(orderId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { bookId: string; rating: number; text?: string }) => {
      const res = await fetch(`/api/orders/${orderId}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      })
      const data = await res.json()
      if (!res.ok) throw data
      return data as { review: Review }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["order", orderId] })
      qc.invalidateQueries({ queryKey: ["book"] })
    },
  })
}

export function useRetryPayment(orderId: string) {
  return useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/orders/${orderId}/pay`, { method: "POST" })
      const data = await res.json()
      if (!res.ok) throw data
      return data as { paymentUrl: string }
    },
  })
}
```

`useGatewayRedirect` is a thin hook that calls `useRetryPayment` and does `window.location.href = paymentUrl`.

### 12. Components to build

| Component | File | Responsibility |
|---|---|---|
| `StatusTracker` | `components/status-tracker.tsx` | Vertical stepper with motion progress; reads current status. |
| `ReviewForm` | `components/review-form.tsx` | Half-star rating input + optional text + submit per book. |
| `StarRatingInput` | `components/star-rating-input.tsx` | 0.5-step star picker (hover + click; keyboard accessible). |
| `OrderSummary` | `components/order-summary.tsx` | Sticky right-column summary used on checkout + pay page. |
| `Price` | `components/price.tsx` | `formatNpr()` → "Rs. 480"; struck-through `originalPrice` when provided. |
| `PaymentOptionRadio` | `components/payment-option-radio.tsx` | Radio with hugeicons icon per method. |
| `EstimatedDelivery` | `components/estimated-delivery.tsx` | Formats `estimatedDelivery` as "Wed, Jul 2". |

### 13. Status badge colors (shared)

| Status | Tailwind color |
|---|---|
| PENDING | amber |
| CONFIRMED | blue |
| OUT_FOR_DELIVERY | indigo |
| DELIVERED | emerald |
| CANCELLED | rose |

Payment status: `PAID` → emerald, `UNPAID` → amber.

## Deliverable

- Customer can complete a purchase: cart → checkout form → submit → success page with estimated delivery.
- Stock decrements safely (atomic, race-safe); sold-out returns `409` and removes the item.
- Order trackable by id at `/track-order` and listed by phone at `/my-orders`.
- Reviews can be submitted only after `DELIVERED`, one per book per order; book rating cache updates.
- Payment retry page works for UNPAID eSewa/Khalti orders (gateway wiring in `05b-payments.md`).
- Auto-cancel of stale unpaid gateway orders restores stock.
- Rate limiting prevents order spam (5/min/IP).

## Verification

```bash
pnpm dev
# cart → /checkout → fill form (valley area + eSewa) → submit → success page shows estimated delivery
# open /track-order → enter id + phone → lands on /orders/[id] → status stepper shows PENDING
# open /my-orders → enter phone → order listed
# in prisma studio, set order.status = DELIVERED → reload order page → "Rate your books" appears
# submit a 4.5-star review → book.ratingSum/ratingCount updated; reload detail shows rating
# simulate sold-out: set book.stock = 0 → checkout with that book → 409 → item removed + toast
# hit POST /api/orders 6× quickly → 6th returns 429
pnpm lint && pnpm tsc --noEmit && pnpm build
```

## Out of scope (this phase)

- Gateway initiate/callback/verify implementation detail — see **`05b-payments.md`**.
- Admin order management + status updates + review moderation — see **`07-admin-orders.md`**.
- SMS/email notifications, review notifications (future).
