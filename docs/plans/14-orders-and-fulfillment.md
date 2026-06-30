# BooksBuy — Orders & Fulfillment

> The order lifecycle, payment flows, stock handling, and customer tracking for BooksBuy. Read alongside `05` (checkout), `07` (admin orders), `13` (UI / badges / cart), and `15` (reviews, which are triggered from this lifecycle). Replaces the COD-only sketch in `05` with the full multi-payment, valley-delivery model.

## 1. Order states

```
PENDING → CONFIRMED → OUT_FOR_DELIVERY → DELIVERED
   │          │              │
   └──────────┴──────────────┴──→ CANCELLED
```

### State diagram

```mermaid
stateDiagram-v2
    [*] --> PENDING
    PENDING --> CONFIRMED: payment verified / admin confirms
    PENDING --> CANCELLED: auto-cancel 30m / customer / admin
    CONFIRMED --> OUT_FOR_DELIVERY: admin ships
    CONFIRMED --> CANCELLED: customer / admin
    OUT_FOR_DELIVERY --> DELIVERED: rider delivers
    DELIVERED --> [*]
    CANCELLED --> [*]
```

### Status semantics

| Status | Meaning | Who can set it |
|---|---|---|
| `PENDING` | Order created, awaiting payment/confirmation | system (on create) |
| `CONFIRMED` | Payment OK (or COD acknowledged by admin) | system (gateway verify), admin |
| `OUT_FOR_DELIVERY` | Handed to rider / on the way | admin |
| `DELIVERED` | Customer received | admin (rider in `09` R8) |
| `CANCELLED` | Voided; stock restored | system (auto-cancel), customer, admin |

**Allowed transitions** (enforced server-side in `PATCH /api/admin/orders/[id]`):

```
PENDING        → CONFIRMED | CANCELLED
CONFIRMED      → OUT_FOR_DELIVERY | CANCELLED
OUT_FOR_DELIVERY → DELIVERED
DELIVERED      → (terminal)
CANCELLED      → (terminal)
```

Any transition not in this list is rejected with `400`.

## 2. Payment status

`paymentStatus` is **independent** of `status`:

| Payment status | Meaning |
|---|---|
| `UNPAID` | No confirmed payment yet |
| `PAID` | Payment confirmed |

Rules:
- A fresh order is always `PENDING` + `UNPAID`.
- **COD** stays `UNPAID` until physical payment on delivery; admin may mark `PAID` when the rider collects.
- **eSewa / Khalti** move to `PAID` only after the gateway callback is verified (§6).
- **Bank Transfer** moves to `PAID` only when admin confirms receipt.
- `PAID` is monotonic — it is not unset by cancellation. A cancelled-but-paid order is handled out-of-band as a **refund** (manual), see §9.

## 3. Order creation flow

`POST /api/orders` — the single entry point used by the checkout in `05`/`13`.

### Input (zod-validated, see `05` for the base schema)

```ts
type CreateOrderInput = {
  customerName: string
  phone: string
  address: string
  city: "Kathmandu" | "Lalitpur" | "Bhaktapur" | "Kirtipur" | "Madhyapur Thimi" | "Budhanilkantha"
  deliveryOption: "KATHMANDU_VALLEY" | "PICKUP_LATER"
  paymentOption: "ESEWA" | "KHALTI" | "BANK_TRANSFER" | "COD"
  items: { bookId: string; quantity: number }[]
}
```

`city` is constrained to the six valley municipalities (the deliverable area). `PICKUP_LATER` ignores `city`.

### Server logic — single `$transaction`

```ts
const order = await prisma.$transaction(async (tx) => {
  const lines = await Promise.all(
    input.items.map(async (line) => {
      const book = await tx.book.findUnique({ where: { id: line.bookId } })
      if (!book) throw new HttpError(404, `Book not found: ${line.bookId}`)
      if (line.quantity < 1) throw new HttpError(400, "Invalid quantity")
      return { book, quantity: line.quantity }
    })
  )

  for (const { book, quantity } of lines) {
    if (book.stock < quantity) {
      throw new HttpError(409, `Insufficient stock for ${book.title}`)
    }
  }

  for (const { book, quantity } of lines) {
    const updated = await tx.book.updateMany({
      where: { id: book.id, stock: { gte: quantity } },
      data: { stock: { decrement: quantity } },
    })
    if (updated.count === 0) {
      throw new HttpError(409, `Just sold out: ${book.title}`)
    }
  }

  const subtotal = lines.reduce((s, { book, quantity }) => s + book.price * quantity, 0)
  const deliveryFee = computeDeliveryFee(input.deliveryOption, subtotal)
  const total = subtotal + deliveryFee
  const estimatedDelivery = computeEstimatedDelivery(new Date())

  return tx.order.create({
    data: {
      customerName: input.customerName,
      phone: input.phone,
      address: input.address,
      city: input.city,
      deliveryOption: input.deliveryOption,
      paymentOption: input.paymentOption,
      status: "PENDING",
      paymentStatus: "UNPAID",
      subtotal,
      deliveryFee,
      total,
      estimatedDelivery,
      items: {
        create: lines.map(({ book, quantity }) => ({
          bookId: book.id,
          title: book.title,
          price: book.price,
          quantity,
        })),
      },
    },
    include: { items: true },
  })
})
```

### Key guarantees

1. **Never trust client prices.** The server re-fetches each book's `price` inside the transaction and recomputes `subtotal`/`total`.
2. **Atomic stock decrement** uses `updateMany` with `WHERE stock >= n`. If two orders race for the last copy, the loser gets `updated.count === 0` → `409 Insufficient stock`. No negative stock.
3. **Delivery fee + ETA computed server-side** (§4, §5) and stored on the order — never derived on the client.
4. **All-or-nothing.** If any line fails, the transaction rolls back; no partial orders, no orphaned stock decrements.

### Response

`201 Created` with the full order (including `id`, `estimatedDelivery`, `total`). The client navigates to `/orders/[id]`. For eSewa/Khalti the client then calls `/api/payments/{provider}/initiate` (§6).

### Insufficient stock → `409`

```json
{ "error": "INSUFFICIENT_STOCK", "message": "Just sold out: Physics Grade 11", "bookId": "..." }
```

The client (`05` checkout) shows a toast, invalidates `useBooks` + `useCart`, and keeps the user on checkout so they can adjust quantities.

## 4. Delivery fee rules

```ts
export function computeDeliveryFee(option: DeliveryOption, subtotal: number): number {
  if (option === "PICKUP_LATER") return 0
  if (subtotal >= 2000) return 0
  return 100
}
```

| `deliveryOption` | Subtotal | Fee |
|---|---|---|
| `KATHMANDU_VALLEY` | `< 2000` | **Rs. 100** |
| `KATHMANDU_VALLEY` | `>= 2000` | **Free** |
| `PICKUP_LATER` | any | **Free** |

`deliveryFee` is stored on the order and shown in `order-summary` (`13`). The "free over Rs.2000" hint appears on the cart drawer and checkout summary.

## 5. Estimated delivery

```ts
function addBusinessDays(from: Date, days: number): Date {
  const d = new Date(from)
  let added = 0
  while (added < days) {
    d.setDate(d.getDate() + 1)
    if (d.getDay() !== 6) added++
  }
  return d
}

export function computeEstimatedDelivery(start: Date): Date {
  return addBusinessDays(start, 3)
}
```

- **2–3 business days** from `createdAt`. The stored `estimatedDelivery` is the conservative upper bound (3 business days).
- **Skip Saturdays** (Nepal's weekend). Sundays are working days.
- Displayed on `order-success` and the tracking page as "Estimated delivery: 2–3 business days (by `<estimatedDelivery>`)".
- `PICKUP_LATER` orders show "Ready for pickup" instead of an ETA.

## 6. Payment flows per option

### eSewa / Khalti (online, gateway-verified)

```
order PENDING + UNPAID
  → POST /api/payments/{provider}/initiate
  → redirect to gateway
  → customer pays
  → gateway callback (su/fu)
  → server verifies signature/lookup
  → mark paymentStatus = PAID + status = CONFIRMED
  → store transactionRef on order
```

- **Initiate** (`POST /api/payments/esewa/initiate`, `POST /api/payments/khalti/initiate`): builds the signed payload for the order `total`, returns the redirect URL (or HTML form for the eSewa form-POST baseline). The order stays `PENDING + UNPAID`.
- **Callback** (`POST /api/payments/esewa/callback`, `POST /api/payments/khalti/callback`): verifies the gateway response (eSewa: signature + lookup; Khalti: lookup to Khalti's verify endpoint). On success, sets `paymentStatus = PAID`, `status = CONFIRMED`, stores `transactionRef`. On failure, leaves the order `PENDING + UNPAID` (user can retry, §7).
- `transactionRef` is stored on the order for reconciliation.

> The eSewa form-POST flow is the MVP baseline. Upgrading to the eSewa Intent API is `09` R3 — same endpoint contract, different signing internals.

### Bank Transfer (manual verification)

```
order PENDING + UNPAID
  → customer sees bank details + order id as reference
  → customer transfers offline
  → admin matches transfer in /admin/orders/[id]
  → admin marks paymentStatus = PAID → status = CONFIRMED
```

- No gateway. The order success page shows the bank account + "Use order id `<shortId>` as reference".
- Admin confirms receipt via `PATCH /api/admin/orders/[id]` with `{ paymentStatus: "PAID" }`, which also flips `status` to `CONFIRMED`.

### COD (cash on delivery)

```
order PENDING + UNPAID
  → admin confirms → status = CONFIRMED (paymentStatus stays UNPAID)
  → admin ships → OUT_FOR_DELIVERY
  → rider delivers → DELIVERED
  → admin/rider collects cash → mark paymentStatus = PAID
```

- COD orders are confirmed without payment. `paymentStatus` stays `UNPAID` through delivery.
- Payment is physical on delivery; admin marks `PAID` after the rider reconciles cash.

## 7. Payment retry

`/orders/[id]/pay` — a page + endpoint for unpaid orders:

- `GET /orders/[id]/pay`: shows the outstanding total and a "Pay now" button per available provider.
- `POST /api/orders/[id]/pay`: re-initiates the gateway for an `UNPAID` order whose `paymentOption` is `ESEWA` or `KHALTI`. Returns the redirect URL.
- Only allowed when `status === "PENDING"` and `paymentStatus === "UNPAID"`. Otherwise `409`.
- Used when a user abandons the gateway and comes back via `/track-order` or `/my-orders`.

## 8. Auto-cancel (unpaid online orders)

eSewa/Khalti orders that never get verified are auto-cancelled.

- **Rule:** if `paymentOption ∈ {ESEWA, KHALTI}` and `status === "PENDING"` and `paymentStatus === "UNPAID"` and `now - createdAt > 30 minutes` → cancel.
- **Where:** checked lazily **on read** — in `GET /api/orders/[id]`, `GET /api/orders` (admin list in `07`), and `/track-order`/`/my-orders`. If the rule matches, the server cancels the order (§10) before returning, so the customer/admin sees the cancelled state immediately. No background worker required for v1.
- A scheduled sweep can be added later (`09` R4) but the on-read check guarantees correctness even without one.

## 9. Cancellations

### Customer cancellation

- Allowed while `status === "PENDING"` or `"CONFIRMED"`.
- `POST /api/orders/[id]/cancel` (identified by order id + phone match from `05`).
- Restores stock (§10). If a gateway payment is `PAID`, mark for **manual refund** (no automated refund in v1) and keep `paymentStatus = PAID`; the row is flagged `refundPending`. If the gateway payment is still pending (unverified), the auto-cancel in §8 + gateway timeout handles the void.
- Resulting `status = CANCELLED`.

### Admin cancellation

- Allowed at any non-terminal status (`PENDING`, `CONFIRMED`, `OUT_FOR_DELIVERY`).
- `PATCH /api/admin/orders/[id]` with `{ status: "CANCELLED" }` (auth required, see `06`).
- Restores stock (§10). For `PAID` orders, admin marks the payment as `refundPending` and handles the refund manually out-of-band.
- Cancels any pending gateway authorization when possible.

### Cancellation while `OUT_FOR_DELIVERY`

- Admin-only. Customer cannot cancel once shipped. Stock is still restored (the books come back to inventory after return).

## 10. Stock restore on cancel

All cancellations restore stock atomically:

```ts
async function restoreStock(tx: PrismaTransaction, orderId: string) {
  const items = await tx.orderItem.findMany({ where: { orderId } })
  await Promise.all(
    items.map((item) =>
      tx.book.update({
        where: { id: item.bookId },
        data: { stock: { increment: item.quantity } },
      })
    )
  )
}

await prisma.$transaction(async (tx) => {
  await restoreStock(tx, order.id)
  await tx.order.update({
    where: { id: order.id },
    data: { status: "CANCELLED" },
  })
})
```

Stock is incremented by the exact `quantity` on each `OrderItem`. Done inside the same transaction as the status flip so the order is never "cancelled with stock still deducted".

## 11. Customer tracking pages

### `/track-order`

- Single form: enter **order id** + **phone**.
- `POST`/`GET` to `/orders/[id]?phone=...`; the server verifies the phone matches the order's `phone` before returning detail (prevents enumeration by order id alone).
- On match → redirect to `/orders/[id]` (the tracking view from `05`/`13`).
- On mismatch → `404`-style error (do not reveal whether the id exists).

### `/my-orders`

- Single input: **phone**.
- `useOrdersByPhone(phone)` (see `13` §6) → `GET /api/orders?phone=...`.
- Lists that phone's orders sorted by `createdAt` desc, each linking to `/orders/[id]`.
- No account required (guest-first, per `05`).

### `/orders/[id]`

- The unified order view: success state right after checkout, and the long-term tracking view.
- Shows `status-tracker` (the stepper from `13` §5), items, totals, delivery address, `estimatedDelivery`, payment option + `paymentStatus` badge (§`13` color map).
- Polls via `useOrder(id)` with `staleTime: 30s` (matches `13` §6) so status updates surface without a manual refresh.
- When `status === "DELIVERED"` → shows "Rate your books" → `review-form` from `15`.

## 12. Reviews trigger

Reviews are unlocked **only** when `status === "DELIVERED"`. This is the single gateway between this doc and `15`:

- `review-form` on `/orders/[id]` renders only for `DELIVERED` orders.
- `POST /api/orders/[id]/reviews` (defined in `15`) re-verifies `status === "DELIVERED"` server-side and that each `bookId` is in the order's items, and enforces `@@unique([orderId, bookId])` — one review per book per order.
- `CANCELLED` orders can never be reviewed, even if they were briefly `CONFIRMED`.

## 13. Admin order management

Surfaces built in `07`, behaviors fixed here:

- **List** (`/admin/orders`): table with status filter, polling 30s (`07`/`13`). Status + payment badges from `13`.
- **Detail** (`/admin/orders/[id]`): customer info, items, totals, `transactionRef` (if any), status update control, payment status toggle (for Bank Transfer / COD).
- **Status update** (`PATCH /api/admin/orders/[id]`): validates the transition against §1's allowed list; rejects illegal moves with `400`.
- **Auto-cancel sweep** runs on the admin list read (§8) so stale unpaid orders don't clutter the dashboard.

## Deliverable

- `POST /api/orders` creates orders atomically with stock decrement, fee, and ETA.
- Four payment options (eSewa, Khalti, Bank Transfer, COD) with correct status/payment transitions.
- Auto-cancel for unpaid online orders after 30 min, with stock restore.
- Customer + admin cancellations with stock restore.
- `/track-order`, `/my-orders`, `/orders/[id]` pages.
- Reviews gate wired to `DELIVERED` (consumed by `15`).

## Verification

```bash
pnpm dev
# COD: checkout → order PENDING+UNPAID → admin confirm → CONFIRMED → ship → DELIVERED → mark PAID
# eSewa: checkout → initiate → (sandbox) callback → PAID + CONFIRMED
# Insufficient stock: add a book with stock 1 to two carts → both checkout → second gets 409
# Auto-cancel: create eSewa order, do not pay, wait 30m (or temporarily lower threshold) → on read it is CANCELLED, stock restored
# Customer cancel: cancel a PENDING order → stock restored
# Admin cancel: cancel a CONFIRMED order → stock restored
# /track-order: enter order id + matching phone → see order; wrong phone → not found
# /my-orders: enter phone → see that phone's orders
pnpm lint && pnpm tsc --noEmit && pnpm build
```

## Out of scope (deferred to `09`)

- Delivery rider assignment + live tracking → `09` R8.
- SMS/email notifications on status change → `09` R4.
- Out-of-valley delivery zones → `09` R12.
- Automated seller payouts (n/a until seller self-listing, `09` R1).
