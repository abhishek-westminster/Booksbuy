# P5b — Payment Gateway Integration (Khalti + eSewa + Bank Transfer + COD)

**Goal:** Integrate Nepal payment methods end-to-end, all server-side. Khalti + eSewa use redirect-to-gateway → server-verify flows. Bank Transfer and COD are offline/manual. Every gateway success is verified server-side; client-side success is never trusted.

> **Depends on:** P5 (`05-checkout.md`) — order creation API, `/orders/[id]/pay` retry route, `transactionRef` + `paymentStatus` fields. This doc implements the `initiate*` / callback / verify helpers referenced from P5.

## Payment methods overview

| Method | Gateway | Flow | Paid when |
|---|---|---|---|
| Khalti | Khalti ePayment | initiate → redirect → callback → server lookup verify | verify returns confirmed |
| eSewa | eSewa Epay | form-POST redirect → status check verify | signature/qty verified |
| Bank Transfer | none (manual) | show store bank details | admin marks PAID |
| COD | none (physical) | order UNPAID until delivery | admin marks delivered (PAID) |

## Shared flow sequence

```
1. Order created  → status=PENDING, paymentStatus=UNPAID, transactionRef=null
2. (eSewa/Khalti) POST /api/payments/<gateway>/initiate → get paymentUrl
3. Browser redirects to gateway → user pays
4. Gateway redirects back to /api/payments/<gateway>/callback?...
5. Server verifies transaction via gateway lookup/signature
6. On success: mark order PAID + status CONFIRMED, store transactionRef
7. On failure: stay UNPAID → user retries at /orders/[id]/pay
8. (Bank) admin manually marks PAID in admin order detail (P7)
9. (COD) admin marks delivered → paymentStatus PAID (P7)
```

Order is created **before** any gateway redirect (see `05-checkout.md` §5). This lets us track the order even if the user abandons payment, and enables retry.

## 1. Khalti integration

**Sandbox:** `https://dev.khalti.com`
**Test creds:** mobile `9800000000`–`9800000005`, MPIN `1111`, OTP `987654`.

### Env

```
KHALTI_SECRET_KEY="test_secret_key_xxxxx"
KHALTI_PUBLIC_KEY="test_public_key_xxxxx"
```

Secret key is **server-only** — never shipped to the client, never prefixed `NEXT_PUBLIC_`.

### Helper — `lib/payments/khalti.ts`

```ts
import { prisma } from "@/lib/prisma"

const BASE_URL = process.env.NODE_ENV === "production"
  ? "https://khalti.com"
  : "https://dev.khalti.com"

type OrderForPayment = { id: string; total: number; customerName: string; items: { title: string; quantity: number }[] }

export async function initiateKhalti(order: OrderForPayment): Promise<{ pidx: string; paymentUrl: string }> {
  const res = await fetch(`${BASE_URL}/api/v2/epayment/initiate/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Key ${process.env.KHALTI_SECRET_KEY}`,
    },
    body: JSON.stringify({
      return_url: `${process.env.NEXT_PUBLIC_APP_URL}/api/payments/khalti/callback?order_id=${order.id}`,
      website_url: process.env.NEXT_PUBLIC_APP_URL,
      amount: order.total * 100,
      purchase_order_id: order.id,
      purchase_order_name: order.items.map((i) => i.title).slice(0, 3).join(", "),
      customer_info: { name: order.customerName },
    }),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.detail ?? "Khalti initiate failed")
  return { pidx: data.pidx, paymentUrl: data.payment_url }
}

export async function verifyKhalti(pidx: string): Promise<{ confirmed: boolean; transactionId: string }> {
  const res = await fetch(`${BASE_URL}/api/v2/epayment/lookup/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Key ${process.env.KHALTI_SECRET_KEY}`,
    },
    body: JSON.stringify({ pidx }),
  })
  const data = await res.json()
  if (!res.ok) throw new Error("Khalti lookup failed")
  return {
    confirmed: data.state?.name === "Completed" || data.status === "Completed",
    transactionId: data.transaction_id ?? data.idx,
  }
}

export async function markOrderPaid(orderId: string, transactionRef: string) {
  await prisma.order.update({
    where: { id: orderId },
    data: { paymentStatus: "PAID", status: "CONFIRMED", transactionRef },
  })
}
```

> `amount` is in paisa → multiply NPR by 100. `purchase_order_id` = our order id.

### API — `app/api/payments/khalti/initiate/route.ts`

```ts
import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { initiateKhalti } from "@/lib/payments/khalti"

export async function POST(request: NextRequest) {
  const { orderId } = await request.json()
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: { items: true } })
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 })
  if (order.paymentStatus === "PAID") return NextResponse.json({ error: "Already paid" }, { status: 400 })
  const { pidx, paymentUrl } = await initiateKhalti(order)
  await prisma.order.update({ where: { id: orderId }, data: { transactionRef: pidx } })
  return NextResponse.json({ paymentUrl })
}
```

### API — `app/api/payments/khalti/callback/route.ts`

```ts
import { NextRequest, NextResponse } from "next/server"
import { verifyKhalti, markOrderPaid } from "@/lib/payments/khalti"
import { prisma } from "@/lib/prisma"

export async function GET(request: NextRequest) {
  const orderId = request.nextUrl.searchParams.get("order_id")
  const pidx = request.nextUrl.searchParams.get("pidx")
  if (!orderId || !pidx) {
    return NextResponse.redirect(new URL("/checkout?error=khalti_invalid", request.url))
  }
  try {
    const { confirmed, transactionId } = await verifyKhalti(pidx)
    if (!confirmed) {
      return NextResponse.redirect(new URL(`/orders/${orderId}?payment=failed`, request.url))
    }
    await markOrderPaid(orderId, transactionId)
    return NextResponse.redirect(new URL(`/orders/${orderId}?payment=success`, request.url))
  } catch {
    return NextResponse.redirect(new URL(`/orders/${orderId}?payment=error`, request.url))
  }
}
```

Server always re-verifies via the Khalti lookup API using `pidx` — the callback params alone are not trusted.

## 2. eSewa integration

**Test creds:** from eSewa developer portal (ePay test merchant). Sandbox `https://uat.esewa.com.np`.

### Env

```
ESEWA_MERCHANT_CODE="EPAYTEST"
ESEWA_SECRET="<from esewa developer portal>"
ESEWA_SUCCESS_URL="https://<app>/api/payments/esewa/callback"
ESEWA_FAILURE_URL="https://<app>/checkout?error=esewa_failed"
```

### Helper — `lib/payments/esewa.ts`

eSewa Epay uses a form-POST redirect with an HMAC-SHA256 signature over `total_amount,transaction_uuid,product_code`. We generate the signature server-side and render a self-submitting form.

```ts
import { createHmac } from "crypto"
import { prisma } from "@/lib/prisma"

const BASE_URL = process.env.NODE_ENV === "production"
  ? "https://esewa.com.np"
  : "https://uat.esewa.com.np"

type OrderForPayment = { id: string; total: number; customerName: string }

export function esewaSignature(amount: string, uuid: string, productCode: string): string {
  const msg = `total_amount=${amount},transaction_uuid=${uuid},product_code=${productCode}`
  return createHmac("sha256", process.env.ESEWA_SECRET!, msg)
    .update(msg)
    .digest("base64")
}

export function initiateEsewa(order: OrderForPayment): { paymentUrl: string } {
  const amount = String(order.total)
  const productCode = process.env.ESEWA_MERCHANT_CODE!
  const signature = esewaSignature(amount, order.id, productCode)
  const params = new URLSearchParams({
    amount,
    tax_amount: "0",
    total_amount: amount,
    transaction_uuid: order.id,
    product_code: productCode,
    product_service_charge: "0",
    product_delivery_charge: "0",
    success_url: process.env.ESEWA_SUCCESS_URL!,
    failure_url: process.env.ESEWA_FAILURE_URL!,
    signed_field_names: "total_amount,transaction_uuid,product_code",
    signature,
  })
  return { paymentUrl: `${BASE_URL}/epay/main?${params.toString()}` }
}

export function verifyEsewaCallback(params: {
  oid: string
  amt: string
  refId: string
}): { verified: boolean; refId: string } {
  const { oid, amt, refId } = params
  const productCode = process.env.ESEWA_MERCHANT_CODE!
  const msg = `total_amount=${amt},transaction_uuid=${oid},product_code=${productCode}`
  const expected = createHmac("sha256", process.env.ESEWA_SECRET!, msg)
    .update(msg)
    .digest("base64")
  return { verified: expected === params.signature, refId }
}

export async function esewaStatusCheck(orderId: string, total: number): Promise<boolean> {
  const res = await fetch(
    `${BASE_URL}/api/v2/epay/transaction/status/?product_code=${process.env.ESEWA_MERCHANT_CODE}&total_amount=${total}&transaction_uuid=${orderId}`,
  )
  if (!res.ok) return false
  const data = await res.json()
  return data.status === "COMPLETE"
}
```

> Note: eSewa callback also includes a `signature` field. Verify it with the same HMAC formula before trusting the callback. Additionally call the status-check endpoint as a second verification. Both must pass.

### API — `app/api/payments/esewa/initiate/route.ts`

```ts
import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { initiateEsewa } from "@/lib/payments/esewa"

export async function POST(request: NextRequest) {
  const { orderId } = await request.json()
  const order = await prisma.order.findUnique({ where: { id: orderId } })
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 })
  if (order.paymentStatus === "PAID") return NextResponse.json({ error: "Already paid" }, { status: 400 })
  const { paymentUrl } = initiateEsewa(order)
  return NextResponse.json({ paymentUrl })
}
```

### API — `app/api/payments/esewa/callback/route.ts`

```ts
import { NextRequest, NextResponse } from "next/server"
import { verifyEsewaCallback, esewaStatusCheck, markOrderPaid } from "@/lib/payments/esewa"

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams
  const oid = sp.get("oid")
  const amt = sp.get("amt")
  const refId = sp.get("refId")
  const signature = sp.get("signature")
  if (!oid || !amt || !refId || !signature) {
    return NextResponse.redirect(new URL("/checkout?error=esewa_invalid", request.url))
  }
  const { verified } = verifyEsewaCallback({ oid, amt, refId, signature })
  if (!verified) {
    return NextResponse.redirect(new URL(`/orders/${oid}?payment=failed`, request.url))
  }
  const order = await prisma.order.findUnique({ where: { id: oid } })
  if (!order) return NextResponse.redirect(new URL("/checkout?error=order_missing", request.url))
  const statusOk = await esewaStatusCheck(oid, order.total)
  if (!statusOk) {
    return NextResponse.redirect(new URL(`/orders/${oid}?payment=failed`, request.url))
  }
  await markOrderPaid(oid, refId)
  return NextResponse.redirect(new URL(`/orders/${oid}?payment=success`, request.url))
}
```

> `markOrderPaid` is shared with Khalti (lives in `lib/payments/khalti.ts` or a common `lib/payments/shared.ts`). Extract to `lib/payments/shared.ts` to avoid circular imports.

## 3. Direct Bank Transfer (no gateway)

- At checkout (when `BANK_TRANSFER` selected) and on the order page, show store bank account details:

| Field | Env var |
|---|---|
| Bank name | `STORE_BANK_NAME` |
| Account name | `STORE_BANK_ACCOUNT_NAME` |
| Account number | `STORE_BANK_ACCOUNT_NUMBER` |

- Order created as `PENDING` + `UNPAID` (no redirect). User lands on the success page with instructions + a note "Your order is confirmed once we verify your transfer."
- Admin manually marks the order `PAID` (and `CONFIRMED`) in the admin order detail page (P7). No gateway, no callback, no auto-cancel (admin judgment).

## 4. Cash on Delivery (no gateway)

- Order created as `PENDING` + `UNPAID`. No redirect.
- `paymentStatus` stays `UNPAID` until the admin marks the order `DELIVERED` (payment handled physically at the door). At that point the admin flow also sets `paymentStatus = PAID`. See `07-admin-orders.md`.

## 5. Auto-cancel of unpaid gateway orders

Applies only to **eSewa / Khalti** orders (not COD, not Bank Transfer). Implemented in `lib/orders/auto-cancel.ts` (see `05-checkout.md` §5): if `status === PENDING && paymentStatus === UNPAID && createdAt > 30 min ago` → restore stock + set `CANCELLED`. Triggered on order read; optionally a server-side interval sweeps all pending gateway orders.

```ts
export async function autoCancelSweep() {
  const cutoff = new Date(Date.now() - 30 * 60 * 1000)
  const stale = await prisma.order.findMany({
    where: {
      status: "PENDING",
      paymentStatus: "UNPAID",
      paymentOption: { in: ["ESEWA", "KHALTI"] },
      createdAt: { lt: cutoff },
    },
    include: { items: true },
  })
  for (const order of stale) {
    await prisma.$transaction(async (tx) => {
      for (const item of order.items) {
        await tx.book.update({ where: { id: item.bookId }, data: { stock: { increment: item.quantity } } })
      }
      await tx.order.update({ where: { id: order.id }, data: { status: "CANCELLED" } })
    })
  }
}
```

## 6. Transaction reference storage

`order.transactionRef` stores:
- Khalti → `transaction_id` from the lookup response (pidx is stored transiently during initiate, replaced by the verified transaction id on success).
- eSewa → `refId` from the callback.

This gives a single audit field for receipts/admin.

## 7. Return URLs

| Gateway | Return URL |
|---|---|
| Khalti | `/api/payments/khalti/callback?order_id=...&pidx=...` |
| eSewa | `/api/payments/esewa/callback?oid=...&amt=...&refId=...&signature=...` |

Both redirect the user to `/orders/[id]?payment=success|failed|error` after verification. The order page reads `?payment=` and toasts accordingly.

## 8. Security checklist

- Server-side verification **always**. Client-side "success" is never trusted.
- Secret keys are server-only (`KHALTI_SECRET_KEY`, `ESEWA_SECRET`) — never `NEXT_PUBLIC_*`, never sent to the browser.
- eSewa callback signature verified via HMAC-SHA256 + status-check endpoint (double verify).
- Khalti callback verified via the lookup API using `pidx` (server-to-server).
- Callback endpoints only mutate the order after successful verification; failed verify redirects with `?payment=failed` and leaves the order `UNPAID` (retryable).
- `return_url` / `success_url` built from `NEXT_PUBLIC_APP_URL` env (not request origin) to prevent open-redirect manipulation.
- Idempotency: `markOrderPaid` is safe to re-run (setting `PAID` when already `PAID` is a no-op; the `paymentStatus === "PAID"` guards in initiate routes prevent duplicate redirects).

## 9. Env checklist

```
NEXT_PUBLIC_APP_URL="http://localhost:3000"
KHALTI_SECRET_KEY=""
KHALTI_PUBLIC_KEY=""
ESEWA_MERCHANT_CODE=""
ESEWA_SECRET=""
ESEWA_SUCCESS_URL=""
ESEWA_FAILURE_URL=""
STORE_BANK_NAME=""
STORE_BANK_ACCOUNT_NAME=""
STORE_BANK_ACCOUNT_NUMBER=""
```

Add all of these to `.env.example` (committed) with placeholder/empty values and to `.env` (gitignored) with real sandbox values.

## 10. Files to create

| File | Purpose |
|---|---|
| `lib/payments/khalti.ts` | initiate + verify + markOrderPaid (shared) |
| `lib/payments/esewa.ts` | signature + initiate + verify + status check |
| `lib/payments/shared.ts` | `markOrderPaid` (shared by both gateways) |
| `app/api/payments/khalti/initiate/route.ts` | POST → paymentUrl |
| `app/api/payments/khalti/callback/route.ts` | GET → verify → redirect |
| `app/api/payments/esewa/initiate/route.ts` | POST → paymentUrl |
| `app/api/payments/esewa/callback/route.ts` | GET → verify → redirect |
| `hooks/use-gateway-redirect.ts` | calls `/api/orders/[id]/pay` then `window.location` |
| `components/bank-transfer-details.tsx` | shows store bank details |

## Deliverable

- Khalti sandbox: checkout with Khalti → redirect → pay with test creds → callback → order `PAID` + `CONFIRMED`, `transactionRef` set.
- eSewa sandbox: checkout with eSewa → redirect → pay → callback (signature + status verified) → order `PAID` + `CONFIRMED`.
- Bank Transfer: order created `UNPAID`, bank details shown; admin marks `PAID` later (P7).
- COD: order created `UNPAID`; admin marks delivered → `PAID` (P7).
- Failed payment → order stays `UNPAID`, user retries at `/orders/[id]/pay`.
- Stale unpaid gateway orders auto-cancel after 30 min with stock restored.

## Verification

```bash
pnpm dev
# Khalti: checkout → Khalti → pay (9800000000 / MPIN 1111 / OTP 987654) → order page shows PAID + CONFIRMED
# eSewa: checkout → eSewa → pay (test creds) → order page shows PAID + CONFIRMED
# Bank Transfer: checkout → success page shows store bank details, order UNPAID
# COD: checkout → success page, order UNPAID + PENDING
# Fail a Khalti payment (cancel at gateway) → order stays UNPAID → /orders/[id]/pay → retry succeeds
# Wait 30 min (or set createdAt back 31 min) → reload order → CANCELLED + stock restored
pnpm lint && pnpm tsc --noEmit && pnpm build
```

## Out of scope (future)

- eSewa Intent API (mobile SDK deep-link flow) — currently using Epay web redirect only.
- Refund flows via gateway APIs.
- Production key rotation tooling.
- Webhook-based verification (currently poll/callback only).
