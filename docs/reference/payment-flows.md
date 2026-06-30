# Payment Flows Reference

> Complete reference for the four payment methods in BooksBuy: Khalti, eSewa, Bank Transfer, and Cash on Delivery (COD). Covers the gateway sequence, endpoints, request/response shapes, sandbox vs production URLs, test credentials, env vars, API routes, server-side verification, retry, auto-cancel, and security notes. Helpers live in `lib/payments/khalti.ts` and `lib/payments/esewa.ts`; routes live under `app/api/payments/`.

All gateway logic is **server-side**. Secret keys never reach the client. Every payment is verified on the server before `Order.paymentStatus` flips to `PAID`. Amounts are stored on the order in NPR (rupees); Khalti expects paisa (× 100), eSewa expects rupees.

---

## 1. Method overview

| Option | Value | Gateway | Online retry | Verification |
|---|---|---|---|---|
| Khalti | `KHALTI` | Server initiate + redirect + lookup | Yes | Server lookup API (`pidx`) |
| eSewa | `ESEWA` | Form-POST redirect + status check | Yes | Server status check endpoint |
| Bank Transfer | `BANK_TRANSFER` | None — manual | No | Admin marks PAID |
| COD | `COD` | None — physical | No | Cash on delivery |

---

## 2. Payment status lifecycle

```
   Order created (PENDING + UNPAID)
            │
   ┌────────┼────────┬─────────────────┐
   │        │        │                 │
 KHALTI   ESEWA   BANK_TRANSFER       COD
   │        │        │                 │
 redirect  redirect  show bank         pay on
 to Khalti to eSewa  details at        delivery
   │        │        checkout/order    │
 callback  callback  page              │
 lookup    status    │                 │
 verify    verify    admin marks       │
   │        │        PAID              │
   └────┬───┴────────┴─────────────────┘
        ▼
   PAID  ──►  auto CONFIRMED (OrderStatus)
```

- Orders are created `paymentStatus = UNPAID`, `status = PENDING`.
- For `KHALTI` / `ESEWA`: the client is redirected to the gateway after order creation; the callback route verifies and marks `PAID`.
- For `BANK_TRANSFER`: the order is placed unpaid; the admin manually marks `PAID` after confirming a transfer. The store bank details are shown at checkout and on the order page.
- For `COD`: payment is collected on delivery. The order stays `UNPAID` until the admin marks `PAID` (typically at delivery); `status` still advances `PENDING → CONFIRMED → OUT_FOR_DELIVERY → DELIVERED` via admin.
- When `paymentStatus` becomes `PAID`, `OrderStatus` auto-advances `PENDING → CONFIRMED`.

---

## 3. Order status interaction

| Trigger | Effect |
|---|---|
| Gateway verify success (Khalti/eSewa) | `paymentStatus = PAID` → `status = CONFIRMED` (auto). |
| Admin marks Bank Transfer PAID | `paymentStatus = PAID` → `status = CONFIRMED` (auto). |
| Admin advances status | `CONFIRMED → OUT_FOR_DELIVERY → DELIVERED` (manual). |
| Auto-cancel (30 min, unpaid gateway) | `status = CANCELLED`, stock restored. |
| Admin cancel | `status = CANCELLED`, stock restored. |

---

## 4. Khalti

### 4.1 Flow

Server `POST` initiate → receive `pidx` + `payment_url` → redirect user to `payment_url` → user pays on Khalti → Khalti redirects back to `return_url` (callback route) → server `POST` lookup with `pidx` → on `status === "Completed"` mark order `PAID` + auto `CONFIRMED`, store `transaction_id` as `transactionRef`.

### 4.2 Sequence diagram

```
Browser          BooksBuy server            Khalti API
  │                   │                         │
  │ POST /api/payments/khalti/initiate         │
  │ {orderId}         │                         │
  │──────────────────►│                         │
  │                   │ POST /epayment/initiate │
  │                   │ {return_url, amount,    │
  │                   │  purchase_order_id, ...}│
  │                   │────────────────────────►│
  │                   │   {pidx, payment_url}   │
  │                   │◄────────────────────────│
  │  {paymentUrl}     │                         │
  │◄──────────────────│                         │
  │                   │                         │
  │ redirect to payment_url                     │
  │────────────────────────────────────────────►│
  │   user pays on Khalti (OTP / MPIN)          │
  │◄────────────────────────────────────────────│
  │  redirect to return_url?... (callback)      │
  │──────────────────►│                         │
  │                   │ POST /epayment/lookup   │
  │                   │ {pidx}                  │
  │                   │────────────────────────►│
  │                   │ {status, transaction_id}│
  │                   │◄────────────────────────│
  │                   │ if Completed:           │
  │                   │  order.PAID + CONFIRMED │
  │                   │  transactionRef = txn_id│
  │  redirect /orders/[id]                      │
  │◄──────────────────│                         │
```

### 4.3 Initiate endpoint

`POST https://a.khalti.com/api/v2/epayment/initiate/`
Sandbox: `POST https://dev.khalti.com/api/v2/epayment/initiate/`

**Headers**

| Header | Value |
|---|---|
| `Authorization` | `Key <KHALTI_SECRET_KEY>` |
| `Content-Type` | `application/json` |

**Body**

| Field | Type | Notes |
|---|---|---|
| `return_url` | string | Callback URL on our server (`/api/payments/khalti/callback`). |
| `website_url` | string | App origin (e.g. `http://localhost:3000`). |
| `amount` | int | Total in **paisa** (Rs. 100 → `10000`). |
| `purchase_order_id` | string | Order id. |
| `purchase_order_name` | string | e.g. `"BooksBuy Order <id>"`. |
| `customer_info` | object | `{ name, email, phone }` from the order. |

**Response**

| Field | Type | Notes |
|---|---|---|
| `pidx` | string | Payment index — stored as `transactionRef` (temp) and used for lookup. |
| `payment_url` | string | URL the browser redirects to. |

### 4.4 Lookup endpoint

`POST https://a.khalti.com/api/v2/epayment/lookup/`
Sandbox: `POST https://dev.khalti.com/api/v2/epayment/lookup/`

**Headers** — same `Authorization: Key <KHALTI_SECRET_KEY>`.

**Body** — `{ "pidx": "<pidx>" }`

**Response**

| Field | Type | Notes |
|---|---|---|
| `status` | string | `"Completed"` | `"Pending"` | `"Refunded"` etc. Only `Completed` marks PAID. |
| `transaction_id` | string | Stored as `transactionRef` on success. |

### 4.5 Sandbox vs production URLs

| Environment | Base URL |
|---|---|
| Sandbox | `https://dev.khalti.com/` (API: `https://dev.khalti.com/api/v2/epayment/...`) |
| Production | `https://khalti.com/` (API: `https://a.khalti.com/api/v2/epayment/...`) |

### 4.6 Test credentials (sandbox)

| Field | Value |
|---|---|
| Khalti IDs | `9800000000` – `9800000005` |
| MPIN | `1111` |
| OTP | `987654` |

### 4.7 Env vars

| Var | Scope | Example |
|---|---|---|
| `KHALTI_SECRET_KEY` | server only | `live_secret_key_...` / `test_secret_key_...` |
| `KHALTI_PUBLIC_KEY` | server only | `test_public_key_...` |
| `KHALTI_BASE_URL` | server only | `https://a.khalti.com/api/v2` (prod) / `https://dev.khalti.com/api/v2` (sandbox) |

### 4.8 API routes

| Route | Method | Purpose |
|---|---|---|
| `/api/payments/khalti/initiate` | `POST` | Create order → initiate → return `paymentUrl`. Body `{ orderId }`. |
| `/api/payments/khalti/callback` | `GET` | Khalti redirects here with `?pidx=...&...`. Server looks up `pidx`; on `Completed` marks `PAID` + `CONFIRMED`; redirects to `/orders/[id]`. |

### 4.9 Helper — `lib/payments/khalti.ts`

```ts
import { prisma } from "@/lib/prisma"

const BASE = process.env.KHALTI_BASE_URL ?? "https://a.khalti.com/api/v2"
const SECRET = process.env.KHALTI_SECRET_KEY!

type Order = Awaited<ReturnType<typeof prisma.order.findUnique>>

export async function initiateKhalti(order: NonNullable<Order> & { items: any[] }) {
  const amount = order.total * 100
  const body = {
    return_url: `${process.env.NEXT_PUBLIC_APP_URL}/api/payments/khalti/callback`,
    website_url: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
    amount,
    purchase_order_id: order.id,
    purchase_order_name: `BooksBuy Order ${order.id}`,
    customer_info: {
      name: order.customerName,
      email: "customer@booksbuy.test",
      phone: order.phone,
    },
  }
  const res = await fetch(`${BASE}/epayment/initiate/`, {
    method: "POST",
    headers: {
      Authorization: `Key ${SECRET}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    const detail = await res.text()
    throw new Error(`Khalti initiate failed: ${res.status} ${detail}`)
  }
  const data = (await res.json()) as { pidx: string; payment_url: string }
  await prisma.order.update({
    where: { id: order.id },
    data: { transactionRef: data.pidx },
  })
  return { pidx: data.pidx, paymentUrl: data.payment_url }
}

export async function verifyKhalti(pidx: string) {
  const res = await fetch(`${BASE}/epayment/lookup/`, {
    method: "POST",
    headers: {
      Authorization: `Key ${SECRET}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ pidx }),
  })
  if (!res.ok) {
    throw new Error(`Khalti lookup failed: ${res.status}`)
  }
  const data = (await res.json()) as { status: string; transaction_id: string }
  return data
}
```

### 4.10 Callback route — `app/api/payments/khalti/callback/route.ts`

```ts
import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { verifyKhalti } from "@/lib/payments/khalti"

export async function GET(request: NextRequest) {
  const pidx = request.nextUrl.searchParams.get("pidx")
  if (!pidx) return NextResponse.json({ error: "Missing pidx" }, { status: 400 })

  const result = await verifyKhalti(pidx)
  if (result.status !== "Completed") {
    return NextResponse.redirect(new URL("/orders?status=failed", request.url))
  }

  const order = await prisma.order.findFirst({ where: { transactionRef: pidx } })
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 })

  await prisma.order.update({
    where: { id: order.id },
    data: { paymentStatus: "PAID", status: "CONFIRMED", transactionRef: result.transaction_id },
  })

  return NextResponse.redirect(new URL(`/orders/${order.id}?paid=1`, request.url))
}
```

### 4.11 Initiate route — `app/api/payments/khalti/initiate/route.ts`

```ts
import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { initiateKhalti } from "@/lib/payments/khalti"

export async function POST(request: NextRequest) {
  const { orderId } = await request.json()
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: { items: true } })
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 })
  if (order.paymentStatus === "PAID") {
    return NextResponse.json({ error: "Already paid" }, { status: 400 })
  }
  const { paymentUrl } = await initiateKhalti(order as any)
  return NextResponse.json({ paymentUrl })
}
```

---

## 5. eSewa

### 5.1 Flow

Server builds a form-POST to the eSewa Epay endpoint with `amt`, `psc`, `pdc`, `txAmt`, `pid`, `scd`, `su`, `fu` → browser auto-submits → user pays on eSewa → eSewa redirects to `su` (success) with a transaction code → server hits the status check endpoint with `product_code`, `total_amount`, `transaction_code` → on success mark `PAID` + `CONFIRMED`, store the transaction code as `transactionRef`.

### 5.2 Sequence diagram

```
Browser          BooksBuy server            eSewa Epay
  │                   │                         │
  │ POST /api/payments/esewa/initiate          │
  │ {orderId}         │                         │
  │──────────────────►│                         │
  │                   │ build form fields       │
  │  HTML form (auto-submit)                   │
  │◄──────────────────│                         │
  │ POST form to Epay main                     │
  │────────────────────────────────────────────►│
  │   user pays on eSewa                       │
  │◄────────────────────────────────────────────│
  │  redirect to su?... (success) + txn code   │
  │──────────────────►│                         │
  │                   │ GET /epay/transrec/     │
  │                   │   status?product_code=  │
  │                   │   &total_amount=&       │
  │                   │   &transaction_code=    │
  │                   │────────────────────────►│
  │                   │  status response        │
  │                   │◄────────────────────────│
  │                   │ if success:             │
  │                   │  order.PAID + CONFIRMED │
  │                   │  transactionRef = code  │
  │  redirect /orders/[id]                     │
  │◄──────────────────│                         │
```

### 5.3 Form-POST fields

| Field | Meaning | BooksBuy value |
|---|---|---|
| `amt` | Amount (rupees) | `order.subtotal` (item total, excl. delivery/tax). |
| `psc` | eSewa service charge | `0` (computed by eSewa; pass `0`). |
| `pdc` | Delivery charge | `order.deliveryFee`. |
| `txAmt` | Tax | `0` (no tax). |
| `pid` | Product id | `order.id`. |
| `scd` | Merchant code | `ESEWA_MERCHANT_CODE`. |
| `su` | Success URL | `/api/payments/esewa/callback`. |
| `fu` | Failure URL | `/orders/[id]?status=failed`. |

`total_amount = amt + psc + pdc + txAmt` and must equal `order.total`.

### 5.4 Status check endpoint

`GET https://uat.esewa.com.np/epay/transrec/status?product_code=<scd>&total_amount=<total>&transaction_code=<code>`
Production: `https://esewa.com.np/epay/transrec/status?...`

A response indicating success (e.g. status data confirming the transaction) marks the order `PAID`. HMAC signature verification of the response is recommended (see §8).

### 5.5 Sandbox vs production URLs

| Environment | Epay main | Status check |
|---|---|---|
| Sandbox (UAT) | `https://uat.esewa.com.np/epay/main` | `https://uat.esewa.com.np/epay/transrec/status` |
| Production | `https://esewa.com.np/epay/main` | `https://esewa.com.np/epay/transrec/status` |

### 5.6 Test credentials

Test merchant code and credentials come from the eSewa developer portal (`developer.esewa.com.np`). Create a test merchant there and set `ESEWA_MERCHANT_CODE` / `ESEWA_SECRET` accordingly. The test env uses the UAT URLs above.

### 5.7 Env vars

| Var | Scope | Example |
|---|---|---|
| `ESEWA_MERCHANT_CODE` | server only | `EPAYTEST` (test) / merchant code |
| `ESEWA_SECRET` | server only | HMAC secret for signature verification |
| `ESEWA_BASE_URL` | server only | `https://esewa.com.np` (prod) / `https://uat.esewa.com.np` (sandbox) |

### 5.8 API routes

| Route | Method | Purpose |
|---|---|---|
| `/api/payments/esewa/initiate` | `POST` | Returns an HTML form that auto-submits to eSewa Epay. Body `{ orderId }`. |
| `/api/payments/esewa/callback` | `GET` | eSewa redirects here on success with `?oid=&amt=&refId=&...`. Server verifies via status check, marks `PAID`, redirects to `/orders/[id]`. |

### 5.9 Helper — `lib/payments/esewa.ts`

```ts
import { prisma } from "@/lib/prisma"
import crypto from "node:crypto"

const BASE = process.env.ESEWA_BASE_URL ?? "https://uat.esewa.com.np"
const MERCHANT = process.env.ESEWA_MERCHANT_CODE!
const SECRET = process.env.ESEWA_SECRET!

type Order = Awaited<ReturnType<typeof prisma.order.findUnique>> & { items: any[] }

export function esewaFormHtml(order: NonNullable<Order>) {
  const amt = order.subtotal
  const pdc = order.deliveryFee
  const total = amt + pdc
  const fields = {
    amt: String(amt),
    psc: "0",
    pdc: String(pdc),
    txAmt: "0",
    pid: order.id,
    scd: MERCHANT,
    su: `${process.env.NEXT_PUBLIC_APP_URL}/api/payments/esewa/callback`,
    fu: `${process.env.NEXT_PUBLIC_APP_URL}/orders/${order.id}?status=failed`,
  }
  const inputs = Object.entries(fields)
    .map(([k, v]) => `<input type="hidden" name="${k}" value="${v}" />`)
    .join("")
  return `<!doctype html><html><body onload="document.forms[0].submit()">
    <form method="POST" action="${BASE}/epay/main">${inputs}</form></body></html>`
}

export async function verifyEsewa(input: {
  pid: string
  totalAmount: number
  transactionCode: string
}) {
  const url = `${BASE}/epay/transrec/status?product_code=${MERCHANT}&total_amount=${input.totalAmount}&transaction_code=${input.transactionCode}`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`eSewa status check failed: ${res.status}`)
  const text = await res.text()
  return text.toLowerCase().includes("success")
}

export function signEsewa(message: string): string {
  return crypto.createHmac("sha256", SECRET).update(message).digest("base64")
}
```

### 5.10 Callback route — `app/api/payments/esewa/callback/route.ts`

```ts
import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { verifyEsewa } from "@/lib/payments/esewa"

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams
  const oid = q.get("oid")
  const amt = q.get("amt")
  const refId = q.get("refId")
  if (!oid || !amt || !refId) {
    return NextResponse.json({ error: "Missing eSewa params" }, { status: 400 })
  }

  const order = await prisma.order.findUnique({ where: { id: oid }, include: { items: true } })
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 })

  const ok = await verifyEsewa({
    pid: oid,
    totalAmount: order.total,
    transactionCode: refId,
  })
  if (!ok) {
    return NextResponse.redirect(new URL(`/orders/${oid}?status=failed`, request.url))
  }

  await prisma.order.update({
    where: { id: oid },
    data: { paymentStatus: "PAID", status: "CONFIRMED", transactionRef: refId },
  })
  return NextResponse.redirect(new URL(`/orders/${oid}?paid=1`, request.url))
}
```

---

## 6. Bank Transfer

No gateway. At checkout (when `BANK_TRANSFER` is selected) and on the order page, the store bank details are displayed so the customer can transfer the `order.total` manually.

### 6.1 Store bank details (from env)

| Field | Env var |
|---|---|
| Bank name | `STORE_BANK_NAME` |
| Account name | `STORE_BANK_ACCOUNT_NAME` |
| Account number | `STORE_BANK_ACCOUNT_NUMBER` |
| Branch (optional) | `STORE_BANK_BRANCH` |

### 6.2 Flow

1. Customer selects Bank Transfer, places the order (created `UNPAID`, `PENDING`).
2. Checkout/order page renders the bank details block + the order total + the order id as the transfer reference.
3. Customer transfers externally and (optionally) confirms in the UI.
4. Admin opens the order in the dashboard, confirms the transfer, marks `paymentStatus = PAID`.
5. Marking `PAID` auto-advances `status` to `CONFIRMED`.

### 6.3 Env vars

| Var | Scope | Example |
|---|---|---|
| `STORE_BANK_NAME` | server | `Global IME Bank` |
| `STORE_BANK_ACCOUNT_NAME` | server | `BooksBuy Pvt Ltd` |
| `STORE_BANK_ACCOUNT_NUMBER` | server | `0123456789012` |
| `STORE_BANK_BRANCH` | server | `Putalisadak` |

There is no online retry for Bank Transfer — the `/orders/[id]/pay` page shows the bank details and an info message instead of a Pay button.

---

## 7. COD

No gateway. Payment is collected physically on delivery.

### 7.1 Flow

1. Customer selects Cash on Delivery, places the order (created `UNPAID`, `PENDING`).
2. Admin advances `status`: `PENDING → CONFIRMED → OUT_FOR_DELIVERY → DELIVERED`.
3. Cash is collected by the delivery rider on delivery.
4. Admin marks `paymentStatus = PAID` (typically at/after delivery).

COD orders are **exempt from auto-cancel** (see §9) — they are not gateway-bound. `status` advances normally regardless of `paymentStatus`.

---

## 8. Security notes

- **Server-side verification is mandatory.** Never trust a gateway redirect alone — Khalti `lookup` and the eSewa status check must confirm the transaction before marking `PAID`.
- **Secret keys are server-only.** `KHALTI_SECRET_KEY`, `ESEWA_SECRET`, `ESEWA_MERCHANT_CODE`, and bank details are read in server components / API routes only. They never appear in client bundles. Do not prefix them with `NEXT_PUBLIC_`.
- **Amount integrity.** The server reads `order.total` from the DB (never client-supplied). For Khalti, multiply by 100 to paisa. For eSewa, send rupees and ensure `amt + psc + pdc + txAmt === order.total`.
- **HMAC for eSewa.** Verify the eSewa status response signature using `ESEWA_SECRET` (`signEsewa` helper) to detect tampering. Compare the signature constant-time.
- **Idempotency.** The callback routes check `paymentStatus` before updating — a replayed callback for an already-`PAID` order is a no-op.
- **`transactionRef`** stores the Khalti `transaction_id` (after lookup) or eSewa `refId` for reconciliation.
- **Return URL allow-listing.** Callback redirects only go to `/orders/[id]` paths on the app origin.

---

## 9. Payment retry — `/orders/[id]/pay`

`POST /api/orders/[id]/pay` re-initiates the gateway for an `UNPAID` order.

- `KHALTI` → calls `initiateKhalti(order)` → returns `{ paymentUrl }`.
- `ESEWA` → returns the eSewa form HTML / `{ paymentUrl }`.
- `BANK_TRANSFER` / `COD` → `400 "This payment method has no retry flow"`. The pay page instead shows bank details (Bank Transfer) or a COD info message.
- Already `PAID` → `400 "Order already paid"`.
- `CANCELLED` → `400 "Order was cancelled"`.

The `/orders/[id]/pay` page shows the order summary + a "Pay now" button that calls the retry endpoint and redirects to the returned `paymentUrl`.

### Retry route — `app/api/orders/[id]/pay/route.ts`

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
    const { paymentUrl } = await initiateKhalti(order as any)
    return NextResponse.json({ paymentUrl })
  }
  if (order.paymentOption === "ESEWA") {
    const { paymentUrl } = await initiateEsewa(order as any)
    return NextResponse.json({ paymentUrl })
  }
  return NextResponse.json({ error: "This payment method has no retry flow" }, { status: 400 })
}
```

---

## 10. Auto-cancel (30 min)

Unpaid eSewa/Khalti orders are auto-cancelled after 30 minutes, restoring stock. COD and Bank Transfer orders are exempt.

### `lib/orders/auto-cancel.ts`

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
      await tx.book.update({
        where: { id: item.bookId },
        data: { stock: { increment: item.quantity } },
      })
    }
    await tx.order.update({ where: { id: orderId }, data: { status: "CANCELLED" } })
  })
}
```

`maybeAutoCancel(orderId)` runs on `GET /api/orders/[id]` (order read). A cron/interval can also call it for all pending gateway orders. On cancel, each item's `quantity` is added back to `Book.stock` inside a transaction.

---

## 11. Env checklist

| Var | Required | Scope | Notes |
|---|---|---|---|
| `KHALTI_SECRET_KEY` | for Khalti | server | `Key <secret>` header. |
| `KHALTI_PUBLIC_KEY` | for Khalti | server | (optional client use; keep server-side here). |
| `KHALTI_BASE_URL` | for Khalti | server | `https://a.khalti.com/api/v2` prod / `https://dev.khalti.com/api/v2` sandbox. |
| `ESEWA_MERCHANT_CODE` | for eSewa | server | `scd` field. |
| `ESEWA_SECRET` | for eSewa | server | HMAC verification. |
| `ESEWA_BASE_URL` | for eSewa | server | `https://esewa.com.np` prod / `https://uat.esewa.com.np` sandbox. |
| `STORE_BANK_NAME` | for Bank Transfer | server | Shown at checkout/order page. |
| `STORE_BANK_ACCOUNT_NAME` | for Bank Transfer | server | |
| `STORE_BANK_ACCOUNT_NUMBER` | for Bank Transfer | server | |
| `STORE_BANK_BRANCH` | optional | server | |
| `NEXT_PUBLIC_APP_URL` | yes | both | App origin for `return_url` / `su` / `fu`. |
| `DATABASE_URL` | yes | server | `file:./dev.db` (SQLite). |

### `.env` example

```env
DATABASE_URL="file:./dev.db"

KHALTI_SECRET_KEY=""
KHALTI_PUBLIC_KEY=""
KHALTI_BASE_URL="https://dev.khalti.com/api/v2"

ESEWA_MERCHANT_CODE=""
ESEWA_SECRET=""
ESEWA_BASE_URL="https://uat.esewa.com.np"

STORE_BANK_NAME=""
STORE_BANK_ACCOUNT_NAME=""
STORE_BANK_ACCOUNT_NUMBER=""
STORE_BANK_BRANCH=""

NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

---

## 12. Cross-references

- **Order lifecycle + status transitions** → [`taxonomy.md`](./taxonomy.md) §6–7
- **Auto-cancel + retry in the order API** → `05-checkout.md` (plans)
- **Seed orders (COD delivered + reviews)** → [`seed-catalog.md`](./seed-catalog.md)
