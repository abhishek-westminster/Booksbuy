# P7 — Admin Orders + Dashboard + Reviews

**Goal:** Admin can view all customer orders, update order/payment status, mark Bank Transfer payments as paid, cancel orders (with stock restore), moderate reviews (hide/delete), and see a dashboard summary. This phase closes the full admin loop.

> **Depends on:** P5 (`05-checkout.md`) Orders API + reviews, P5b (`05b-payments.md`) payment statuses, P6 (`06-admin-auth-books.md`) admin auth + `verifyAdminToken` + middleware. The customer-facing tracking page (`/orders/[id]`) already consumes the same order data; this phase adds the admin surface that mutates it.

## Tasks

### 1. Admin orders API

#### `app/api/admin/orders/route.ts` — `GET` list (auth)

```ts
import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { isAuthenticated } from "@/lib/auth"

export async function GET(request: NextRequest) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  const status = request.nextUrl.searchParams.get("status")
  const where = status && status !== "ALL" ? { status: status as never } : {}
  const orders = await prisma.order.findMany({
    where,
    include: { items: true },
    orderBy: { createdAt: "desc" },
    take: 200,
  })
  return NextResponse.json({ orders })
}
```

List all orders with items, filter by `status`, sorted `createdAt` desc. Auth required (`verifyAdminToken` via `isAuthenticated`).

#### `app/api/admin/orders/[id]/route.ts` — `GET` detail + `PATCH` status/payment (auth)

```ts
import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { isAuthenticated } from "@/lib/auth"

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!(await isAuthenticated())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const order = await prisma.order.findUnique({ where: { id }, include: { items: true, reviews: true } })
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 })
  return NextResponse.json({ order })
}

const patchSchema = z.object({
  status: z.enum(["PENDING", "CONFIRMED", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"]).optional(),
  markPaid: z.boolean().optional(),
})

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!(await isAuthenticated())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const body = await request.json().catch(() => null)
  const parsed = patchSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: "Invalid", issues: parsed.error.flatten() }, { status: 400 })
  const { status, markPaid } = parsed.data

  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id }, include: { items: true } })
    if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 })

    if (status === "CANCELLED" && order.status !== "CANCELLED") {
      for (const item of order.items) {
        await tx.book.update({ where: { id: item.bookId }, data: { stock: { increment: item.quantity } } })
      }
    }

    const data: Record<string, unknown> = {}
    if (status) data.status = status
    if (markPaid) {
      data.paymentStatus = "PAID"
      if (order.status === "PENDING") data.status = "CONFIRMED"
    }
    if (status === "DELIVERED" && order.paymentOption === "COD") {
      data.paymentStatus = "PAID"
    }

    const updated = await tx.order.update({ where: { id }, data })
    return NextResponse.json({ order: updated })
  })
}
```

PATCH handles three concerns:
1. **Status update** — any valid `OrderStatus`.
2. **Mark Bank Transfer paid** — `markPaid: true` sets `paymentStatus = PAID` (and `CONFIRMED` if still `PENDING`). Used by the admin "Mark Bank Transfer paid" button.
3. **Cancel** — sets `CANCELLED` and **restores stock** for every item (only if not already cancelled, to avoid double-restore). Admin can cancel anytime.
4. **COD delivery** — marking `DELIVERED` on a COD order also sets `paymentStatus = PAID` (cash collected at the door).

### 2. Admin orders page — `app/admin/orders/page.tsx`

Table columns: order id (short, first 8 chars), customer name, phone, items count, total, delivery option, payment option, payment status badge, order status badge, estimated delivery, created date, view action.

| Element | Behavior |
|---|---|
| Status filter | select: ALL / PENDING / CONFIRMED / OUT_FOR_DELIVERY / DELIVERED / CANCELLED |
| Payment status filter | (optional) ALL / PAID / UNPAID |
| Polling | `refetchInterval: 30_000` to surface new orders |
| View action | → `/admin/orders/[id]` |

Status badge colors (shared with customer view):

| Status | Color |
|---|---|
| PENDING | amber |
| CONFIRMED | blue |
| OUT_FOR_DELIVERY | indigo |
| DELIVERED | emerald |
| CANCELLED | rose |

Payment status: `PAID` → emerald, `UNPAID` → amber.

### 3. Admin order detail page — `app/admin/orders/[id]/page.tsx`

Sections:
1. **Customer info** — name, phone, address, cityArea.
2. **Delivery + payment options** — delivery option, payment option, payment status badge, `transactionRef` if present.
3. **Items table** — title, qty, price, originalPrice, line total.
4. **Totals** — subtotal, deliveryFee, total (all via `<Price>`).
5. **Estimated delivery** — formatted date.
6. **Status update control** — select/segmented control → `useUpdateOrderStatus()` (`PATCH`). Optimistic update + toast on success. Allowed transitions are guided but not hard-gated (admin judgment).
7. **Mark Bank Transfer paid** button — shown only when `paymentOption === BANK_TRANSFER && paymentStatus === UNPAID`. Calls PATCH with `markPaid: true`.
8. **Cancel order** button — `Dialog` confirm → PATCH `status: CANCELLED` (restores stock).
9. **Status timeline** — same `StatusTracker` as customer view, current state highlighted.

### 4. Admin dashboard — `app/admin/page.tsx`

Overview cards + recent activity. All data via server queries (auth already enforced by middleware for `/admin`).

| Card | Computation |
|---|---|
| Total books | `prisma.book.count({ where: { deletedAt: null } })` |
| Total orders | `prisma.order.count()` |
| Pending orders | `prisma.order.count({ where: { status: "PENDING" } })` |
| Total revenue | `prisma.order.aggregate({ _sum: { total }, where: { status: "DELIVERED", paymentStatus: "PAID" } })` |

Below cards:
- **Recent orders (5)** — latest 5 with quick status badge + link.
- **Low-stock books** — `stock <= 2`, `deletedAt: null`, ordered by stock asc, limit 10.
- **Quick links** — Manage Books, View Orders, Moderate Reviews.

### 5. Admin layout — `app/admin/layout.tsx`

Sidebar nav: Dashboard, Books, Orders, Reviews, Logout. Logout → `POST /api/admin/logout` → redirect `/admin/login`. Show admin username (from JWT payload) if available. Active link highlight. Mobile: collapsible sidebar (Sheet).

### 6. Admin reviews API

#### `app/api/admin/reviews/route.ts` — `GET` list (auth)

```ts
import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { isAuthenticated } from "@/lib/auth"

export async function GET(request: NextRequest) {
  if (!(await isAuthenticated())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const reviews = await prisma.review.findMany({
    include: { book: { select: { title: true } }, order: { select: { customerName: true } } },
    orderBy: { createdAt: "desc" },
  })
  return NextResponse.json({ reviews })
}
```

#### `app/api/admin/reviews/[id]/route.ts` — `PATCH` toggle hidden + `DELETE` (auth)

```ts
import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { isAuthenticated } from "@/lib/auth"

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!(await isAuthenticated())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { hidden } = await request.json()
  const review = await prisma.review.update({ where: { id }, data: { hidden: !!hidden } })
  return NextResponse.json({ review })
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!(await isAuthenticated())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  return prisma.$transaction(async (tx) => {
    const review = await tx.review.findUnique({ where: { id } })
    if (!review) return NextResponse.json({ error: "Not found" }, { status: 404 })
    await tx.review.delete({ where: { id } })
    await tx.book.update({
      where: { id: review.bookId },
      data: { ratingSum: { decrement: review.rating }, ratingCount: { decrement: 1 } },
    })
    return NextResponse.json({ ok: true })
  })
}
```

**Toggle hidden** — reviews are public immediately on creation (P5); admin can hide (removes from public book detail display, keeps in DB). **Delete** — removes the review and decrements the book's `ratingSum`/`ratingCount` cache atomically (inverse of the review-create transaction in P5).

### 7. Admin reviews page — `app/admin/reviews/page.tsx`

Table of all reviews: book title, reviewer name (from `order.customerName`), rating stars (half-star display), text, date, hidden toggle, delete button.

| Element | Behavior |
|---|---|
| Hidden toggle | `Switch` → PATCH `hidden: !hidden` → invalidate list |
| Delete | `Dialog` confirm → DELETE → invalidate list + book queries |
| Rating display | `StarRatingDisplay` (read-only half-star) |
| Empty state | "No reviews yet." |

### 8. TanStack Query hooks — `hooks/use-admin-orders.ts`

```ts
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { Order, Review } from "@prisma/client"

export function useAdminOrders(status: string) {
  return useQuery({
    queryKey: ["admin-orders", status],
    queryFn: async () => {
      const res = await fetch(`/api/admin/orders?status=${status}`)
      if (!res.ok) throw new Error("Failed")
      return (await res.json()).orders as (Order & { items: unknown[] })[]
    },
    staleTime: 30_000,
    refetchInterval: 30_000,
  })
}

export function useAdminOrder(id: string) {
  return useQuery({
    queryKey: ["admin-order", id],
    queryFn: async () => {
      const res = await fetch(`/api/admin/orders/${id}`)
      if (!res.ok) throw new Error("Failed")
      return (await res.json()).order as Order & { items: unknown[]; reviews: Review[] }
    },
    enabled: !!id,
    staleTime: 15_000,
  })
}

export function useUpdateOrderStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: { id: string; status?: string; markPaid?: boolean }) => {
      const res = await fetch(`/api/admin/orders/${vars.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: vars.status, markPaid: vars.markPaid }),
      })
      if (!res.ok) throw (await res.json())
      return (await res.json()).order as Order
    },
    onSuccess: (order) => {
      qc.setQueryData(["admin-order", order.id], order)
      qc.invalidateQueries({ queryKey: ["admin-orders"] })
      qc.invalidateQueries({ queryKey: ["order", order.id] })
    },
  })
}
```

### 9. TanStack Query hooks — `hooks/use-admin-reviews.ts`

```ts
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { Review } from "@prisma/client"

export function useAdminReviews() {
  return useQuery({
    queryKey: ["admin-reviews"],
    queryFn: async () => {
      const res = await fetch("/api/admin/reviews")
      if (!res.ok) throw new Error("Failed")
      return (await res.json()).reviews as (Review & { book: { title: string }; order: { customerName: string } })[]
    },
    staleTime: 30_000,
  })
}

export function useToggleReviewHidden() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: { id: string; hidden: boolean }) => {
      const res = await fetch(`/api/admin/reviews/${vars.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hidden: vars.hidden }),
      })
      if (!res.ok) throw (await res.json())
      return (await res.json()).review as Review
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-reviews"] }); qc.invalidateQueries({ queryKey: ["book"] }) },
  })
}

export function useDeleteReview() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => fetch(`/api/admin/reviews/${id}`, { method: "DELETE" }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-reviews"] }); qc.invalidateQueries({ queryKey: ["book"] }) },
  })
}
```

### 10. Files to create

| File | Purpose |
|---|---|
| `app/api/admin/orders/route.ts` | GET list (filter by status) |
| `app/api/admin/orders/[id]/route.ts` | GET detail + PATCH status/markPaid/cancel |
| `app/api/admin/reviews/route.ts` | GET list |
| `app/api/admin/reviews/[id]/route.ts` | PATCH hidden + DELETE |
| `app/admin/page.tsx` | dashboard |
| `app/admin/layout.tsx` | sidebar + logout |
| `app/admin/orders/page.tsx` | orders table |
| `app/admin/orders/[id]/page.tsx` | order detail + status control |
| `app/admin/reviews/page.tsx` | reviews moderation table |
| `hooks/use-admin-orders.ts` | admin order hooks |
| `hooks/use-admin-reviews.ts` | admin review hooks |
| `components/star-rating-display.tsx` | read-only half-star renderer |
| `components/status-tracker.tsx` | shared vertical stepper (P5 builds it; admin reuses) |

## Deliverable

- Admin dashboard with summary stats (books, orders, pending, revenue from delivered+paid), recent orders, low-stock list.
- Admin sees all orders, filters by status, polls for new orders every 30s.
- Admin updates order status (optimistic + toast), marks Bank Transfer paid, cancels orders (stock restored).
- COD order marked delivered → `paymentStatus` becomes `PAID`.
- Customer tracking page (`/orders/[id]`) reflects admin status changes immediately (shared query invalidation).
- Admin moderates reviews: toggle hidden, delete (book rating cache updated).

## Verification

```bash
pnpm dev
# place an order as customer (COD) → log in as admin → /admin/orders → see it (polls)
# update status PENDING → CONFIRMED → OUT_FOR_DELIVERY → DELIVERED
# open customer /orders/[id] → status reflects change
# mark a DELIVERED COD order → paymentStatus = PAID
# place a BANK_TRANSFER order → admin detail → "Mark Bank Transfer paid" → PAID + CONFIRMED
# cancel an order → stock restored in prisma studio
# customer reviews a delivered book → /admin/reviews shows it → toggle hidden → hidden on book detail → delete → rating cache decremented
# /admin dashboard shows correct counts + revenue
pnpm lint && pnpm tsc --noEmit && pnpm build
```

## Out of scope (future)

- Admin revenue chart / analytics dashboard (future).
- Delivery rider tracking (future).
- Email/SMS notifications on status change (future).
- Reviews notification to admin (future).
- FAQ page (future).
