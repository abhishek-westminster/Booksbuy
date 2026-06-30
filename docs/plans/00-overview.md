# BooksBuy — Project Overview

> An admin-managed second-hand books marketplace for Grade 11 & 12 students in Nepal. Students browse a guided drill-down (Class → Stream → Subject), add used books to a server-side cart, and check out with eSewa, Khalti, Bank Transfer, or Cash on Delivery, delivered inside Kathmandu Valley. Admins manage listings, orders, and reviews. No seller-side.

## Goal

Give Nepali +2 students a calm, trustworthy place to buy affordable used textbooks, guides, and question banks — 40% off new prices, delivered to the Valley. Admins run the entire catalog and order lifecycle from a guarded dashboard. The project runs on a single machine with zero external services: Next.js API routes + SQLite + Prisma handle everything.

## Tech Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router) + React 19 + TypeScript |
| Styling | Tailwind CSS v4 + shadcn/ui (New York, Slate base) |
| Server state | @tanstack/react-query (+ devtools) |
| Client UI state | zustand (drawer/menu/quick-view flags ONLY) |
| Cart | SERVER-SIDE — TanStack Query reads + `useMutation` writes + `cart_id` cookie |
| Forms | react-hook-form + zod + @hookform/resolvers |
| Animation | motion (motion.dev) |
| Icons | hugeicons-react (primary) + lucide-react (shadcn peer) + react-icons |
| Database | SQLite + Prisma ORM |
| Auth | JWT (jose) in httpOnly cookie — admin only; customers are guests |
| Password hashing | bcryptjs (admin password hash in env) |
| Payments | eSewa + Khalti (server-side) + Direct Bank Transfer + COD |
| Package manager | pnpm 11.0.9 |
| Dev runner | tsx (seed script) |

## Key Decisions

1. **Data layer:** Next.js API routes + SQLite + Prisma. Zero external services. Runs locally end-to-end.
2. **Admin auth:** JWT cookie (jose) + env credentials (`ADMIN_USERNAME` / `ADMIN_PASSWORD_HASH` via bcryptjs). `middleware.ts` guards `/admin/*` and `/api/admin/*`. Customers are guests — no customer accounts.
3. **Book images:** Local upload to `/public/uploads` via a Next.js API route. Seed books use generated SVG covers (subject-colored spine, branded with the BooksBuy mark). No external storage.
4. **Payments:** eSewa + Khalti + Direct Bank Transfer + COD. Gateway integration is server-side (`lib/payments/khalti.ts`, `lib/payments/esewa.ts`) with initiate + callback routes. `transactionRef` stored on Order.
5. **Cart is SERVER-SIDE:** TanStack Query reads (`useQuery(["cart"])`) and `useMutation` writes, followed by `invalidateQueries(["cart"])`. Cart identity is a `cart_id` httpOnly cookie. Cart items are NEVER stored in zustand.
6. **zustand is UI state ONLY:** `cartOpen`, `filterOpen`, `mobileMenuOpen`, `quickViewBookId`. No books, no cart items, no prices in the UI store.
7. **Scope:** Admin-managed marketplace. Students browse and buy. Seller-side listing is out of scope.

## User Roles

### Customer (guest — no account)
- Browse via guided drill-down: Class → Stream → Subject → Books
- Filter by `bookType` chips, search globally from the navbar
- View book detail with cover preview (front/back swipe), price, stock, delivery info, reviews
- Add to server-side cart, adjust quantity, remove
- Check out with name, phone, valley address, delivery + payment option
- Pay via eSewa / Khalti / Bank Transfer / COD
- Track order by id + phone; view past orders by phone
- Rate delivered books (half-star, optional text)

### Admin (auth required)
- Log in with env credentials (JWT cookie)
- Dashboard: book count, order count, pending orders, revenue, low-stock list, recent orders
- Book CRUD: add, edit, soft-delete, image upload
- Order management: list, filter by status, view detail, advance status
- Review moderation: list, hide, delete

## Taxonomy

### Class
`11`, `12` → stored as `ELEVEN`, `TWELVE`

### Streams (3)
`Science`, `Management`, `Humanities` → `SCIENCE`, `MANAGEMENT`, `HUMANITIES`

### Subjects (per stream)

Common subjects — **English**, **Nepali**, **Social Studies/Life Skill** — appear in all three streams. Use a `STREAM_SUBJECTS` map in `lib/constants/taxonomy.ts`.

| Stream | Subjects |
|---|---|
| Science | English, Nepali, Social Studies/Life Skill, Physics, Chemistry, Mathematics, Biology, Computer Science |
| Management | English, Nepali, Social Studies/Life Skill, Accountancy, Economics, Business Studies, Business Mathematics, Marketing, Computer Science, Hotel Management |
| Humanities | English, Nepali, Social Studies/Life Skill, Economics, Sociology, Psychology, Political Science, History, Geography, Population Studies, Computer Science (optional) |

> Computer Science is a subject under both Science and Management (and optional in Humanities).

`Subject` enum (20 values): `ENGLISH`, `NEPALI`, `SOCIAL_STUDIES`, `PHYSICS`, `CHEMISTRY`, `MATHEMATICS`, `BIOLOGY`, `COMPUTER_SCIENCE`, `ACCOUNTANCY`, `ECONOMICS`, `BUSINESS_STUDIES`, `BUSINESS_MATHEMATICS`, `MARKETING`, `HOTEL_MANAGEMENT`, `SOCIOLOGY`, `PSYCHOLOGY`, `POLITICAL_SCIENCE`, `HISTORY`, `GEOGRAPHY`, `POPULATION_STUDIES`.

### Book Type
`Textbook`, `Guide`, `Solution`, `Old Is Gold`, `Question Bank`, `Practical Book`, `Notes` → `TEXTBOOK`, `GUIDE`, `SOLUTION`, `OLD_IS_GOLD`, `QUESTION_BANK`, `PRACTICAL_BOOK`, `NOTES`

### Condition
`Like New`, `Good`, `Used`, `Heavily Used` → `LIKE_NEW`, `GOOD`, `USED`, `HEAVILY_USED`

| Condition | Badge color |
|---|---|
| Like New | emerald |
| Good | sky |
| Used | amber |
| Heavily Used | rose |

### Order Status
`PENDING` → `CONFIRMED` → `OUT_FOR_DELIVERY` → `DELIVERED` ( + `CANCELLED` )

### Payment Status
`UNPAID` / `PAID`

### Payment Options
`ESEWA`, `KHALTI`, `BANK_TRANSFER`, `COD`

## Delivery Model

- **Valley-only delivery areas:** Kathmandu, Lalitpur, Bhaktapur, Kirtipur, Madhyapur Thimi, Budhanilkantha
- **Delivery option:** `KATHMANDU_VALLEY` (Rs. 100 fee) or `PICKUP_LATER` (free)
- **Free delivery** on orders over Rs. 2000
- **Out-of-valley:** pickup-later fallback only — no delivery
- **Address:** City/Area dropdown (valley areas) + freeform street address
- **ETA:** `order.createdAt + 2–3 business days` (skip weekends), stored as `estimatedDelivery` on Order

| Scenario | Fee |
|---|---|
| Valley delivery, subtotal < Rs. 2000 | Rs. 100 |
| Valley delivery, subtotal ≥ Rs. 2000 | Free |
| Pickup later | Free |
| Out of valley | Pickup only (no delivery) |

## Reviews & Ratings

- Reviews allowed only after an order reaches `DELIVERED`
- Half-star precision: `0.5`–`5.0`, stored as `Float`
- Stars required, text optional
- Reviews are public immediately; admin can hide (moderation)
- One review per book per order — `@@unique([orderId, bookId])`
- Book carries `ratingSum` (Float) + `ratingCount` (Int) cache for fast card display
- Review fields: `id`, `bookId`, `orderId`, `customerName`, `rating`, `text?`, `hidden`, `createdAt`

## Pricing

- `originalPrice` — the new-book price (shown struck-through)
- `price` — the selling price, **auto-computed as 60% of `originalPrice`** (40% off)
- `formatNpr()` utility in `lib/format.ts` renders `480` → `"Rs. 480"`

Example: a book with `originalPrice = 800` sells at `price = 480`, displayed as ~~Rs. 800~~ **Rs. 480** with a "40% off" tag.

## Guided Shopping Flow

Students never face a wall of books. `/books` is a guided drill-down:

1. **Class panels** — Class 11, Class 12
2. **Stream panels** — Science, Management, Humanities
3. **Subject panels** — drawn from `STREAM_SUBJECTS[stream]`
4. **Books grid** — filtered by class + stream + subject, plus `bookType` filter chips

URL syncs every step: `?classLevel=11&stream=SCIENCE&subject=PHYSICS&bookType=GUIDE`. A breadcrumb shows `Books › Class 11 › Science › Physics`. `motion.dev` handles panel transitions and grid stagger entrance. TanStack Query keys: `bookKeys.list({ classLevel, stream, subject, bookType })`, `bookKeys.detail(id)`.

## Server-Side Cart Architecture

Cart lives on the server, keyed by a `cart_id` httpOnly cookie (`lib/cart-token.ts`).

- **Reads:** `useCart()` → `useQuery({ queryKey: ["cart"] })` hitting `GET /api/cart`
- **Writes:** `useAddToCart`, `useUpdateQty`, `useRemoveFromCart` → `useMutation` followed by `invalidateQueries(["cart"])`
- **API:** `GET /api/cart`, `POST /api/cart` (create + set cookie), `POST /api/cart/items` (add, clamp to stock), `PATCH /api/cart/items/[id]` (qty, clamp 1–maxStock, remove at 0), `DELETE /api/cart/items/[id]`
- **Navbar badge:** count derived from `useCart().data` (the query is shared/subscribed)
- **Drawer open state:** the only cart-related thing in zustand is `cartOpen: boolean`

## UI Design Direction

- Background: near-white `#FAFAFA`; cards: pure white; borders: soft gray `neutral-200`
- Subtle custom shadow tokens: `shadow-book`, `shadow-card`, `shadow-lift`
- Radii: cards `rounded-xl`, buttons `rounded-lg`, badges `rounded-md`
- Primary accent: `emerald-600` for primary actions
- Typography: Inter, generous spacing (`py-16 md:py-24` sections)
- `BookCoverPreview`: front/back cover swipe (opacity + translateX crossfade, **no 3D flip**)
- Stream badge colors: Science → sky, Management → violet, Humanities → amber
- Condition badge colors: Like New → emerald, Good → sky, Used → amber, Heavily Used → rose

## Folder Layout (target)

```
booksbuy/
├─ app/
│  ├─ (shop)/
│  │  ├─ page.tsx (home)
│  │  ├─ books/page.tsx (guided flow)
│  │  ├─ books/[id]/page.tsx (detail)
│  │  ├─ search/page.tsx
│  │  ├─ checkout/page.tsx
│  │  ├─ orders/[id]/page.tsx (tracking + rate books)
│  │  ├─ orders/[id]/pay/page.tsx (retry payment)
│  │  ├─ my-orders/page.tsx
│  │  ├─ track-order/page.tsx
│  │  └─ returns/page.tsx (policy)
│  ├─ admin/
│  │  ├─ login/page.tsx
│  │  ├─ page.tsx (dashboard)
│  │  ├─ books/page.tsx
│  │  ├─ books/new/page.tsx
│  │  ├─ books/[id]/edit/page.tsx
│  │  ├─ orders/page.tsx
│  │  ├─ orders/[id]/page.tsx
│  │  └─ reviews/page.tsx
│  ├─ api/
│  │  ├─ books/route.ts (GET list)
│  │  ├─ books/[id]/route.ts (GET)
│  │  ├─ books/[id]/reviews/route.ts (GET reviews)
│  │  ├─ cart/route.ts (GET, POST create)
│  │  ├─ cart/items/route.ts (POST add item)
│  │  ├─ cart/items/[id]/route.ts (PATCH qty, DELETE)
│  │  ├─ orders/route.ts (POST, GET by phone)
│  │  ├─ orders/[id]/route.ts (GET)
│  │  ├─ orders/[id]/reviews/route.ts (POST review)
│  │  ├─ orders/[id]/pay/route.ts (POST retry payment)
│  │  ├─ admin/login/route.ts
│  │  ├─ admin/logout/route.ts
│  │  ├─ admin/books/route.ts (POST)
│  │  ├─ admin/books/[id]/route.ts (PATCH, DELETE)
│  │  ├─ admin/orders/route.ts (GET)
│  │  ├─ admin/orders/[id]/route.ts (GET, PATCH status)
│  │  ├─ admin/reviews/route.ts (GET)
│  │  ├─ admin/reviews/[id]/route.ts (PATCH hide, DELETE)
│  │  ├─ upload/route.ts (POST image)
│  │  ├─ payments/khalti/initiate/route.ts
│  │  ├─ payments/khalti/callback/route.ts
│  │  ├─ payments/esewa/initiate/route.ts
│  │  └─ payments/esewa/callback/route.ts
│  ├─ layout.tsx
│  └─ globals.css
├─ components/
│  ├─ ui/ (shadcn primitives)
│  ├─ layout/ (navbar, footer, mobile-menu)
│  ├─ books/ (book-cover-preview, book-card, book-grid, book-quick-view, badges, price, book-type-filter)
│  ├─ guided-flow/ (class-panels, stream-panels, subject-panels, flow-breadcrumb)
│  ├─ cart/ (cart-drawer, cart-row, cart-summary)
│  ├─ checkout/ (checkout-form, delivery-fields, payment-options, order-summary)
│  ├─ order/ (order-success, status-tracker)
│  ├─ home/ (hero, class-cards, trust-badges)
│  ├─ reviews/ (star-rating, review-form, review-list, review-card)
│  └─ shared/ (empty-state, error-state, section-heading)
├─ hooks/
│  ├─ use-books.ts
│  ├─ use-cart.ts
│  ├─ use-orders.ts
│  ├─ use-reviews.ts
│  ├─ use-admin-orders.ts
│  ├─ use-admin-books.ts
│  └─ use-recently-viewed.ts
├─ stores/
│  └─ use-ui-store.ts
├─ lib/
│  ├─ prisma.ts
│  ├─ auth.ts
│  ├─ utils.ts
│  ├─ cart-token.ts
│  ├─ format.ts (formatNpr)
│  ├─ validations/ (order.ts, book.ts, login.ts, review.ts)
│  ├─ queries/ (book.ts)
│  ├─ constants/ (taxonomy.ts, delivery.ts)
│  └─ payments/ (khalti.ts, esewa.ts)
├─ prisma/
│  ├─ schema.prisma
│  └─ seed.ts
├─ public/uploads/
└─ middleware.ts
```

## Conventions

- Server Components by default; `"use client"` only where interactivity is required.
- All forms use react-hook-form + zod schemas in `lib/validations/`.
- Server state via TanStack Query with typed hooks in `hooks/`.
- Cart is server-side (TanStack Query + `cart_id` cookie). zustand holds UI flags only.
- Books are soft-deleted (`deletedAt`) — hidden from the store, referenced rows preserved.
- Stock decrement uses Prisma `$transaction` with a conditional update to prevent races.
- Rate limiting on `POST /api/orders` via an in-memory IP limiter.
- No comments in code unless requested.
- Run `pnpm lint` + `pnpm tsc --noEmit` + `pnpm build` after each phase.

## Phased Plan Index

Nineteen files. Each phase ships a demoable slice. Phases 00–04 are written in this pass; 05–18 are planned and cross-referenced here.

| # | File | Ships |
|---|---|---|
| 00 | `00-overview.md` | This document — master overview, decisions, taxonomy, plan index |
| 01 | `01-foundation.md` | Deps, shadcn, providers, app shell, design tokens, env |
| 02 | `02-data-layer.md` | Prisma schema (Book/Order/OrderItem/Review), enums, seed, query helpers |
| 03 | `03-shop-books.md` | Books API, TanStack hooks, home, guided flow, detail, covers, search, recently viewed |
| 04 | `04-cart.md` | Server-side cart — API, cookie token, hooks, drawer, badge |
| 05 | `05-checkout.md` | Checkout form, delivery fields, payment options, order summary, zod validation |
| 06 | `06-orders-tracking.md` | Orders API (create/get-by-phone/get-by-id), success page, status tracker, my-orders, track-order |
| 07 | `07-payments.md` | eSewa + Khalti initiate/callback, Bank Transfer, COD, retry payment, transactionRef |
| 08 | `08-reviews.md` | Reviews API, star-rating (half-star), review form, review list, rating cache, moderation hooks |
| 09 | `09-admin-auth.md` | JWT (jose) auth, login/logout API, login page, middleware guards, bcryptjs hash script |
| 10 | `10-admin-books.md` | Admin book CRUD API, list/new/edit pages, soft delete, image upload route |
| 11 | `11-admin-orders.md` | Admin orders API, list/detail pages, status update, dashboard with stats + low-stock |
| 12 | `12-admin-reviews.md` | Admin reviews API (list/hide/delete), moderation page |
| 13 | `13-delivery-returns.md` | Delivery info page, returns policy page, valley-area constants, ETA helper |
| 14 | `14-rate-limiting.md` | In-memory IP rate limiter on `POST /api/orders`, security hardening pass |
| 15 | `15-seo.md` | `generateMetadata`, Product JSON-LD on book detail, sitemap, robots, OpenGraph |
| 16 | `16-polish-states.md` | Loading skeletons, empty states, error boundaries, not-found pages |
| 17 | `17-polish-motion-a11y.md` | Motion choreography, `useReducedMotion`, responsive nav, keyboard/a11y pass |
| 18 | `18-deployment.md` | Prod env, build, README, final end-to-end smoke test |

## Reference Docs

These phase docs are self-contained but cross-reference each other:

- **Data model & enums** → `02-data-layer.md`
- **Taxonomy constants** → `02-data-layer.md` (`lib/constants/taxonomy.ts`), delivery constants → `13-delivery-returns.md`
- **Cart architecture** → `04-cart.md`
- **Payments** → `07-payments.md` (`lib/payments/*`)
- **Reviews** → `08-reviews.md`
- **Admin auth & guards** → `09-admin-auth.md`, `middleware.ts`
- **UI tokens & components** → `01-foundation.md`, component specs in `03-shop-books.md`

## Status

- [x] pnpm installed (v11.0.9)
- [x] Next.js scaffold exists (`booksbuy/`)
- [x] `00-overview.md` rewritten
- [x] `01-foundation.md` rewritten
- [x] `02-data-layer.md` rewritten
- [x] `03-shop-books.md` rewritten
- [x] `04-cart.md` rewritten
- [ ] P1 Foundation implemented
- [ ] P2 Data layer implemented
- [ ] P3 Shop books implemented
- [ ] P4 Cart implemented
- [ ] P5 Checkout (`05-checkout.md`)
- [ ] P6 Orders & tracking (`06-orders-tracking.md`)
- [ ] P7 Payments (`07-payments.md`)
- [ ] P8 Reviews (`08-reviews.md`)
- [ ] P9 Admin auth (`09-admin-auth.md`)
- [ ] P10 Admin books (`10-admin-books.md`)
- [ ] P11 Admin orders (`11-admin-orders.md`)
- [ ] P12 Admin reviews (`12-admin-reviews.md`)
- [ ] P13 Delivery & returns (`13-delivery-returns.md`)
- [ ] P14 Rate limiting (`14-rate-limiting.md`)
- [ ] P15 SEO (`15-seo.md`)
- [ ] P16 Polish — states (`16-polish-states.md`)
- [ ] P17 Polish — motion & a11y (`17-polish-motion-a11y.md`)
- [ ] P18 Deployment (`18-deployment.md`)
