# BooksBuy — Future Roadmap

> Post-MVP roadmap for BooksBuy. The MVP (docs `01`–`08` plus `13` UI design system, `14` orders & fulfillment, `15` reviews & ratings) ships an admin-managed, valley-only, multi-payment used-books store for Grade 11/12 students in Nepal. This file lists everything we are consciously deferring, organized by category, with effort sizing and dependencies on the current MVP.

## Effort key

| Size | Meaning (relative to MVP baseline) |
|---|---|
| **S** | ~1–2 days. Small surface, isolated change, no new subsystem. |
| **M** | ~3–5 days. Touches multiple layers (data + API + UI) or one external integration. |
| **L** | ~1–2+ weeks. New subsystem, new auth model, or multi-party external integration. |

## Dependency notation

Dependencies reference other plan docs by file prefix, e.g. `14` = `14-orders-and-fulfillment.md`, `06` = `06-admin-auth-books.md`. "MVP" means the full P1–P8 + `13`/`14`/`15` baseline must be shipped first.

## Roadmap index

| # | Item | Category | Effort | Depends on |
|---|---|---|---|---|
| R1 | Seller / student self-listing | Marketplace | **L** | R2 (customer accounts) |
| R2 | Customer accounts | Customer | **M** | `05` checkout |
| R3 | eSewa Intent API upgrade | Payments | **S** | `14` eSewa form-POST flow |
| R4 | SMS / Email notifications | Operations | **M** | `14` order lifecycle |
| R5 | Reviews reminder notification | Operations | **S** | `15` reviews, R4 |
| R6 | FAQ / Help page | Content | **S** | `13` layout components |
| R7 | Admin revenue dashboard chart | Admin | **S** | `07` admin dashboard |
| R8 | Delivery rider tracking | Operations | **L** | `14` fulfillment |
| R9 | Wishlist | Customer | **S** | `13` UI store |
| R10 | Coupon codes | Pricing | **M** | `05` checkout, `14` orders |
| R11 | ISBN-based real covers | Catalog | **S** | `06` book create |
| R12 | Out-of-valley delivery expansion | Operations | **L** | `14` delivery rules |
| R13 | Book condition photos | Catalog | **S** | `06` image upload |
| R14 | Multi-currency (NPR + USD) | Customer | **S** | `13` price component |
| R15 | Related-books algorithm upgrade | Discovery | **M** | `03` related books |

---

## Marketplace

### R1 — Seller / student self-listing  · `L` · depends on R2

**Goal:** Let a student list their own old book. Admin verifies the listing before it goes live. When a buyer purchases, the seller is notified and coordinates hand-off/payout.

**Why:** Moves BooksBuy from a single-admin inventory to a real peer marketplace — the original product vision. Unlocks inventory the admin could never source alone.

**Approach:**
1. Reuse the customer account from R2; add a `Seller` profile (phone, stream, preferred settlement: cash / eSewa / Khalti).
2. New `Listing` model in Prisma with status enum: `PENDING_REVIEW` → `APPROVED` / `REJECTED` → (on sale) → `SOLD`. A `Listing` maps to a `Book` row once approved, with `sellerId` + `commissionRate` (default 10%).
3. Seller flow: `/sell` → pick class/stream/subject, enter title/author/condition/photos/asking price → suggested price computed at 60% of `originalPrice` (matches MVP pricing rule in `13`). Submit → status `PENDING_REVIEW`.
4. Admin flow: new tab in `/admin/listings` — table of pending listings with approve/reject + price override. On approve, create/merge a `Book` row and mark `APPROVED`.
5. Purchase flow: existing checkout in `14` runs unchanged; on `CONFIRMED`, create a `SellerNotification` and decrement listing. On `DELIVERED`, mark listing `SOLD` and queue payout.
6. Payouts: manual reconciliation first (admin marks paid); automated split via eSewa/Khalti disbursement is a later sub-task.

**Files (new):** `prisma/schema.prisma` (Listing, Seller, SellerNotification), `app/api/listings/*`, `app/(shop)/sell/*`, `app/admin/listings/*`, `hooks/use-listings.ts`.

**Risks:** Inventory quality control (bad photos, wrong subject), dispute resolution, payout fraud. Start with admin-reviewed + manual payout.

---

## Customer

### R2 — Customer accounts  · `M` · depends on `05` checkout

**Goal:** Optional sign-up (email or phone + OTP) giving customers order history, saved addresses, and a wishlist home. Guest checkout stays the default.

**Why:** Repeated buyers (students across two grades) want to track orders without saving order IDs. Saved addresses speed up re-ordering. Required foundation for R1 and R9 persistence.

**Approach:**
1. Reuse the JWT-in-cookie auth pattern from `06`, but for customers with a separate `Customer` model and a separate cookie name (`bb_customer`).
2. Auth methods: phone + OTP (Sparrow SMS, shares R4) OR email + password. Keep it light — one method first (email/password), add OTP later.
3. Link existing orders by `phone` retroactively on first login (the `phone` field on `Order` in `14` is the join key).
4. Saved addresses: CRUD on `/account/addresses`, select at checkout.
5. Migration of the server-side cart (`14`) to be owned by `customerId` when logged in, falling back to `cart_id` cookie for guests.

**Files (new):** `prisma/schema.prisma` (Customer, Address), `app/api/auth/customer/*`, `app/(shop)/account/*`, `lib/auth/customer.ts`.

**Notes:** Do not gate checkout behind login. Guest-first is a hard constraint from the MVP.

### R9 — Wishlist  · `S` · depends on `13` UI store

**Goal:** "Save for later" on a book. Heart icon on `book-card` and book detail. Wishlist page lists saved books with availability + price.

**Why:** Books sell fast and restock slowly; students want to watch a title. Low-cost, high-engagement.

**Approach:**
1. If R2 is shipped: `Wishlist` table `{ customerId, bookId }`, server-backed via TanStack Query.
2. If R2 is NOT shipped yet: persist locally in a `bb_wishlist` cookie/localStorage and read client-side. Upgrade to server-backed when accounts land.
3. UI: heart toggle on cards (uses `useState` locally, mirrors `BookCoverPreview`'s local-state pattern from `13`); wishlist icon in navbar with count badge (subscribed via query, same pattern as the cart badge in `13` §6).
4. New `/wishlist` page reusing `book-grid` from `13`.

**Files:** `components/books/wishlist-toggle.tsx`, `app/(shop)/wishlist/page.tsx`, `hooks/use-wishlist.ts`.

### R14 — Multi-currency (NPR + USD)  · `S` · depends on `13` price component

**Goal:** Show a USD reference price next to NPR for international students / diaspora buyers. NPR stays the source of truth at checkout.

**Why:** Many Nepali students abroad buy for relatives. A reference USD figure builds trust on pricing.

**Approach:**
1. Single `components/books/price.tsx` (from `13`) gains an optional `showUsd` prop.
2. Exchange rate stored in an env var `USD_TO_NPR` (e.g. `133.5`), refreshed manually each release. No live FX API for v1.
3. Display: `Rs. 600` primary, `≈ $4.49` muted secondary. Never used in order totals — `14` stores NPR only.
4. A small currency toggle in the navbar writes to the `useUiStore` from `13` (UI state only — no server impact).

**Files:** `components/books/price.tsx` (edit), `lib/currency.ts`.

**Risks:** Stale rate misleads. Label clearly as "approx." and freeze NPR at checkout.

---

## Payments

### R3 — eSewa Intent API upgrade  · `S` · depends on `14` eSewa form-POST flow

**Goal:** Replace the MVP eSewa form-POST (hidden form + `su`/`fu` URLs) with the newer eSewa Intent API: server creates a signed intent, returns a redirect URL, callback verifies signature.

**Why:** Intent API is the recommended path, supports mobile deep-linking, and avoids exposing raw amounts in the redirect. The form-POST flow in `14` is the simplest baseline; this is a drop-in upgrade at the same endpoints.

**Approach:**
1. Keep the endpoint contract from `14`: `POST /api/payments/esewa/initiate` and `POST /api/payments/esewa/callback`.
2. `initiate`: build payload `{ amount, tax_amount, product_service_charge, product_delivery_charge, product_id, unique_id }`, sign with `HMAC_SHA256(secret, message)` → base64. POST to eSewa Intent create endpoint → get `esewa_id` + redirect URL. Store `transactionRef = unique_id` on the order (same field as `14`).
3. `callback`: verify the returned signature with the public key / shared secret before marking `paymentStatus = PAID` + `status = CONFIRMED` (identical state transitions to `14`).
4. Retry path `/orders/[id]/pay` from `14` stays the same; only the signing internals change.

**Files:** `lib/payments/esewa.ts` (rewrite internals), endpoints unchanged.

---

## Operations

### R4 — SMS / Email notifications  · `M` · depends on `14` order lifecycle

**Goal:** Send order confirmation, status updates, and delivery alerts. SMS via Sparrow SMS (Nepal), email via SendGrid.

**Why:** Students check SMS far more than email in Nepal; delivery alerts reduce "where is my order?" admin load. Foundation for R5 and R2's OTP.

**Approach:**
1. New `lib/notify.ts` with `sendSms(phone, message)` and `sendEmail(to, template, vars)`. Both read API keys from env.
2. Sparrow SMS: POST to their API with `token`, `from`, `to` (977 prefix), `text`. Keep messages under 160 chars, Romanized Nepali + English.
3. SendGrid: dynamic templates for `order_placed`, `order_confirmed`, `order_out_for_delivery`, `order_delivered`, `order_cancelled`.
4. Trigger points hook into the exact status transitions defined in `14`:
   - `PENDING` created → `order_placed`
   - `CONFIRMED` → `order_confirmed`
   - `OUT_FOR_DELIVERY` → `order_out_for_delivery`
   - `DELIVERED` → `order_delivered`
   - `CANCELLED` → `order_cancelled`
5. Add a `Notification` table for audit + retry (status: `QUEUED`/`SENT`/`FAILED`). A tiny cron or on-read sweep retries FAILED (mirrors the auto-cancel-on-read pattern in `14`).

**Files:** `lib/notify.ts`, `lib/notify/sparrow.ts`, `lib/notify/sendgrid.ts`, `prisma/schema.prisma` (Notification), `app/api/notifications/*` (admin view).

**Risks:** SMS costs per message — gate behind a env flag `SMS_ENABLED` so dev/staging stays dry.

### R5 — Reviews reminder notification  · `S` · depends on `15` reviews, R4

**Goal:** One day after an order is `DELIVERED`, send a single SMS/email linking to `/orders/[id]#review` so the customer can rate each book (flow defined in `15`).

**Why:** Reviews drive conversion on book detail pages (`15`); unprompted review rate is near zero.

**Approach:**
1. On `DELIVERED` transition (same transition point as `14`), schedule a `ReviewReminder` (orderId, sendAt = deliveredAt + 24h, sent = false).
2. Sweep on-read (reuse the `14` on-read sweep pattern) or a daily cron: send reminder if `sendAt < now && !sent && no review exists` for that `(orderId, bookId)` — the unique constraint from `15` makes "no review exists" a cheap check.
3. Reminder deep-links to the review form on `/orders/[id]` (the `review-form` component from `15`).
4. Respect a `NOTIFY_REVIEWS` env flag.

**Files:** `prisma/schema.prisma` (ReviewReminder), `lib/notify/review-reminder.ts`.

### R8 — Delivery rider tracking  · `L` · depends on `14` fulfillment

**Goal:** Assign a rider to an order, share live status updates, and let the customer see "Out for delivery — rider X, ETA Y".

**Why:** Closes the gap between `OUT_FOR_DELIVERY` and `DELIVERED` in `14`. Reduces failed deliveries and phone-tag.

**Approach:**
1. New `Rider` model (name, phone, vehicle, active). Admin assigns rider on the `CONFIRMED → OUT_FOR_DELIVERY` transition in `14`.
2. Rider-facing page `/rider/[token]` (magic link, no app install): list of assigned orders, tap to mark `DELIVERED` with proof-of-delivery photo + geostamp.
3. Customer order tracking page (`/orders/[id]` from `14`/`05`) gains a rider card when `OUT_FOR_DELIVERY`: rider name, phone, live ETA.
4. Live updates via TanStack Query polling (30s, same cadence as orders in `13` §6) — no WebSocket needed for v1.
5. Status changes flow through the same `PATCH /api/admin/orders/[id]` from `07`, plus a new `POST /api/rider/orders/[id]/deliver` (token-authed).

**Files:** `prisma/schema.prisma` (Rider, Assignment, DeliveryProof), `app/api/rider/*`, `app/rider/[token]/page.tsx`, `components/order/rider-card.tsx`.

**Risks:** Rider adoption (make the magic-link page dead simple), proof-of-delivery storage (reuse `/public/uploads` from `06`).

### R12 — Out-of-valley delivery expansion  · **L** · depends on `14` delivery rules

**Goal:** Deliver outside Kathmandu Valley by partnering with national couriers (Pathao, Nepal Can Move, Thulo).

**Why:** MVP is valley-only (`14`); nationwide is the obvious growth axis.

**Approach:**
1. Generalize the `DeliveryOption` enum from `14` to support zones: `KATHMANDU_VALLEY`, `PATHAO_NATIONWIDE`, `NEPAL_CAN_MOVE_NATIONWIDE`, `PICKUP_LATER`.
2. Delivery fee rules in `14` (`computeDeliveryFee`) become a zone table: valley = Rs.100 / free over Rs.2000 (unchanged), outside-valley = courier rate by district (looked up from a `District` seed table).
3. ETA: valley stays 2–3 business days (`14`); outside-valley = 3–6 business days, skip Saturdays.
4. Integrate courier APIs for waybill creation + tracking; fall back to manual waybill entry first.
5. Admin order detail (`07`) shows the courier + waybill number.

**Files:** `prisma/schema.prisma` (DeliveryZone, District), `lib/delivery/fees.ts` (extend `14`), `lib/delivery/couriers/*`.

**Risks:** Courier API reliability; build the manual waybill fallback first and ship one zone at a time.

---

## Content

### R6 — FAQ / Help page  · `S` · depends on `13` layout components

**Goal:** A single `/help` page answering: delivery areas, condition meanings, returns, payment methods, pricing (40% off rule from `13`).

**Why:** Reduces repetitive support questions; required for trust on a first-time-buyer audience.

**Approach:**
1. Static page `app/(shop)/help/page.tsx` using `section-heading` and `empty-state`-adjacent layout primitives from `13`.
2. Content sections: Delivery areas (list the 6 valley cities from `14`), Book conditions (the 4 conditions + badge colors from `13`), Returns & refunds (tie to the cancellation rules in `14`), Payment methods (eSewa/Khalti/Bank/COD from `14`), Pricing (originalPrice struck-through, 60% rule from `13`).
3. Anchor-link table of contents; motion scroll reveal (reuse `13` §4 transition easing).
4. Keep copy in the MDX/route file — no CMS for v1.

**Files:** `app/(shop)/help/page.tsx`, `components/shared/section-heading.tsx` (reuse).

---

## Admin

### R7 — Admin revenue dashboard chart  · **S** · depends on `07` admin dashboard

**Goal:** Add a hand-rolled SVG revenue chart to the dashboard from `07` — weekly and monthly revenue, no chart library.

**Why:** Admins want to see trends; adding a chart lib contradicts the lightweight stack. A 150-line SVG line/bar chart is enough.

**Approach:**
1. New API `GET /api/admin/stats/revenue?bucket=week|month&range=12` returning `[{ label, revenue, orders }]`. Revenue = sum of `total` for `DELIVERED` orders in the bucket (matches the revenue definition in `07`).
2. `components/admin/revenue-chart.tsx`: pure SVG `<path>` line + area gradient + x-axis labels + hover tooltip (a motion-following dot). Bar fallback for monthly.
3. Toggle between week/month via the `useUiStore` pattern from `13` (local UI state) or a simple `useState`.
4. Colors: emerald-600 line (the one accent from `13`), neutral-200 grid, neutral-500 labels.
5. Reuse the `staleTime` 30s for orders from `13` §6.

**Files:** `app/api/admin/stats/revenue/route.ts`, `components/admin/revenue-chart.tsx`, `hooks/use-admin-stats.ts`.

---

## Pricing

### R10 — Coupon codes  · `M` · depends on `05` checkout, `14` orders

**Goal:** Admin-created discount codes: flat off, percent off, free delivery, minimum-subtotal门槛. Applied at checkout.

**Why:** Promotions for exam season / new term; the obvious growth lever once the base funnel works.

**Approach:**
1. New `Coupon` model: `code` (unique, uppercase), `type` (`FLAT`/`PERCENT`/`FREE_DELIVERY`), `value`, `minSubtotal`, `maxUses`, `uses`, `validFrom`, `validTo`, `active`.
2. `POST /api/orders` from `14` gains an optional `couponCode`; the `$transaction` re-validates the coupon inside the same tx (re-fetch, check `uses < maxUses`, dates, `minSubtotal`), applies discount to `subtotal`/`deliveryFee`, and increments `uses` atomically.
3. Checkout UI (`05`/`13`): a "Have a coupon?" input below the order summary; TanStack Query `useMutation` to `POST /api/coupons/validate` for live preview, then final validation on submit.
4. Admin: `/admin/coupons` CRUD table mirroring the books table pattern from `06`.

**Files:** `prisma/schema.prisma` (Coupon), `app/api/coupons/*`, `app/admin/coupons/*`, `components/checkout/coupon-field.tsx`, `hooks/use-coupons.ts`.

**Risks:** Race on `maxUses` — the in-transaction `updateMany` with `where: { uses: { lt: maxUses } }` pattern from `14` stock decrement handles it cleanly.

---

## Catalog

### R11 — ISBN-based real covers  · `S` · depends on `06` book create

**Goal:** When an admin enters an ISBN while creating/editing a book (`06`), fetch the real cover from the Open Library Covers API and store it locally.

**Why:** Generated SVG covers (from `13` placeholder spec) are clean but real covers convert better. ISBN lookup is free and needs no key.

**Approach:**
1. Add optional `isbn` field to `Book` (Prisma, `06` schema).
2. On admin book create/edit, call `https://covers.openlibrary.org/b/isbn/{isbn}-L.jpg` server-side; if it returns a real image (content-type + size > 1KB), download to `/public/uploads/` (reuse the upload path from `06`) and set `imageUrl`.
3. Fall back to the SVG placeholder from `13` if no cover / no ISBN.
4. A "Fetch cover" button in the admin form so the admin can retry/override.

**Files:** `prisma/schema.prisma` (isbn), `lib/books/openlibrary.ts`, `app/admin/books/[id]/edit/page.tsx` (add button).

### R13 — Book condition photos  · **S** · depends on `06` image upload

**Goal:** Beyond the cover, let the admin upload condition photos (front, back, spine/wear) that appear on the book detail page so buyers trust the condition grade.

**Why:** "Used" / "Heavily Used" badges from `13` are abstract; photos justify the price and cut disputes.

**Approach:**
1. New `BookPhoto` model `{ bookId, url, kind: FRONT|BACK|SPINE|WEAR, order }`.
2. Reuse the `/api/upload` route from `06`; the admin book form gets a multi-file uploader with kind tags.
3. Book detail page (`03`/`13` §5) shows a horizontal strip of condition photos below the `BookCoverPreview`, opening in a `Dialog` lightbox on click (shadcn `Dialog` from `13`).
4. Carousel uses motion swipe with the same easing as `BookCoverPreview` in `13` §4.

**Files:** `prisma/schema.prisma` (BookPhoto), `app/api/books/[id]/photos/*`, `components/books/condition-photos.tsx`.

---

## Discovery

### R15 — Related-books algorithm upgrade  · `M` · depends on `03` related books

**Goal:** Replace the MVP "same subject" related-books heuristic from `03` with a better signal: co-purchased books + same subject + same class, scored.

**Why:** "Customers who bought this also bought" surfaces long-tail inventory the same-subject heuristic misses.

**Approach:**
1. Build a co-purchase score from `OrderItem` pairs in `14`: for each book, count how often it shares an order with each other book. Store top-N in a `BookRelated` cache table `{ bookId, relatedId, score }`, rebuilt nightly (or on-read lazily).
2. Ranking: `coPurchaseScore * 3 + sameSubject(1) + sameClass(0.5) + sameStream(0.25)`. Dedupe, exclude the current book and out-of-stock.
3. Fall back to same-subject when `coPurchaseScore` is zero (cold start) — preserves the `03` behavior.
4. API: add `related` to `GET /api/books/[id]` response or a new `GET /api/books/[id]/related?limit=8`.
5. UI unchanged: the related grid on book detail from `13` §5 just reads the new signal.

**Files:** `prisma/schema.prisma` (BookRelated), `lib/queries/related.ts`, `app/api/books/[id]/related/route.ts`.

---

## Suggested sequencing

A pragmatic order that respects dependencies and ships value early:

1. **R6** FAQ/Help and **R11** ISBN covers and **R13** condition photos and **R7** revenue chart — all `S`, no hard deps, immediate polish.
2. **R2** Customer accounts — unblocks R1, R9-server, R5 targeting.
3. **R4** SMS/Email notifications — unblocks R5; high perceived value.
4. **R9** Wishlist (server-backed now that R2 exists) and **R5** Reviews reminder and **R3** eSewa Intent — all `S` once their deps land.
5. **R10** Coupon codes and **R15** Related-books — `M`, growth levers.
6. **R14** Multi-currency — `S`, nice-to-have.
7. **R1** Seller self-listing — `L`, the big marketplace pivot.
8. **R8** Rider tracking and **R12** Out-of-valley — `L`, operational scale.

## Out of scope (still)

- Native mobile app (the responsive PWA from `13` is enough).
- AI book recommendations beyond the co-purchase score in R15.
- Automated seller payouts (R1 ships manual reconciliation first).
- Live FX rates (R14 uses a frozen env rate).
