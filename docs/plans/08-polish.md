# P8 — Polish & Production Readiness

**Goal:** Loading/empty/error states, motion transitions, responsive + SEO + accessibility, performance tuning, lint/typecheck/build pass, README, and a final smoke test. Ship a production-ready MVP.

> **Depends on:** All prior phases. This phase hardens the UI across P3–P7 surfaces and gates the release on `pnpm lint && pnpm tsc --noEmit && pnpm build`.

## Tasks

### 1. Loading states

- `loading.tsx` skeletons in: `(shop)/books`, `(shop)/books/[id]`, `(shop)/orders/[id]`, `admin/books`, `admin/orders`, `admin/orders/[id]`.
- Skeleton components in `components/skeletons/`:
  - `BookCardSkeleton` — gray card block + shimmer.
  - `BookDetailSkeleton` — large cover block + meta lines.
  - `OrderTableSkeleton` — table row shimmer.
  - `CheckoutSummarySkeleton` — sticky column block.
- TanStack Query: use `isPending`/`isFetching` to render skeletons (not spinners). `placeholderData: keepPreviousData` on paginated book lists to avoid flicker on filter change.

### 2. Empty states

| Surface | Empty state |
|---|---|
| Books listing (no filter match) | friendly message + "Clear filters" button (resets URL params) |
| Search (no results) | "No books found for '<q>'" + suggestion to adjust query |
| Cart drawer | "Your cart is empty" + "Browse books" CTA |
| `/my-orders` (no orders) | "No orders found for this number." |
| `/track-order` (not found) | "No order with that id + phone." |
| Admin orders (none) | "No orders yet." |
| Admin reviews (none) | "No reviews yet." |

All empty states include an icon (hugeicons) + a primary CTA where relevant.

### 3. Error states

- `error.tsx` boundaries in `(shop)/` and `admin/` — friendly error UI with a "Try again" button (calls `reset()`).
- API 404 on book/order → styled `not-found.tsx` (shop + admin variants).
- TanStack Query mutation error → `toast.error(...)` with the server message (sold-out, rate-limited, invalid).
- Out-of-stock race at checkout (`409 "Just sold out"`) → clear toast naming the book + remove item from cart + stay on checkout (form values preserved).
- Gateway payment failure (`/orders/[id]?payment=failed`) → banner on order page + link to `/orders/[id]/pay`.
- `global-error.tsx` at root for uncaught errors.

### 4. Motion / animation

Using `motion` (motion.dev). Respect `prefers-reduced-motion` via `useReducedMotion` — all animations degrade to instant/no-op when reduced.

| Surface | Animation |
|---|---|
| Home hero | fade-in + parallax-lite (translateY on scroll) |
| Category cards | staggered entrance (`staggerChildren`) |
| Book grid | staggered card entrance |
| Cart drawer | slide-in (Sheet) + item layout animations on add/remove |
| Checkout | form → success block transition (`AnimatePresence`) |
| Order success | checkmark pop (scale 0→1 spring) |
| Status stepper | progress fill animation to current step |
| Admin panels | subtle fade/slide on route transitions |
| Book cover preview | front/back swipe (opacity + translateX, no 3D) |

```tsx
import { motion, useReducedMotion } from "motion/react"

export function BookGrid({ books }: { books: Book[] }) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{ visible: { transition: { staggerChildren: reduce ? 0 : 0.05 } } }}
    >
      {books.map((b) => (
        <motion.div key={b.id} variants={{ hidden: { opacity: 0, y: reduce ? 0 : 12 }, visible: { opacity: 1, y: 0 } }}>
          <BookCard book={b} />
        </motion.div>
      ))}
    </motion.div>
  )
}
```

### 5. Responsive design

| Breakpoint | Behavior |
|---|---|
| Mobile (sm) | filter sidebar → `Sheet` (left/bottom) toggled by "Filters" button; cart drawer full-height; admin tables horizontal scroll OR card fallback; navbar hamburger |
| Tablet (md) | 2–3 col book grid; filter sidebar inline |
| Desktop (lg/xl) | 4 col grid; sticky filter sidebar + sticky checkout summary |

Test all breakpoints: sm, md, lg, xl. Admin tables: `overflow-x-auto` wrapper with `min-w` on table; on very small screens switch to a stacked card layout per order/book.

### 6. SEO + metadata

- `generateMetadata` for:
  - Home — title/description for BooksBuy.
  - Books listing — title reflects active filters.
  - Book detail — `title`, `description` from book fields, OG image = front cover.
- OpenGraph tags on book detail (image = book cover, price in description).
- **Product schema JSON-LD** on book detail (`<script type="application/ld+json">`) with name, image, offers (price NPR), availability (in stock / out of stock), condition.

```tsx
export function BookJsonLd({ book }: { book: Book }) {
  const json = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: book.title,
    image: book.frontCoverImage,
    offers: {
      "@type": "Offer",
      price: book.price,
      priceCurrency: "NPR",
      availability: book.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      itemCondition: conditionSchemaMap[book.condition],
    },
  }
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(json) }} />
}
```

- `robots.txt` (allow shop, disallow `/admin`, `/api`).
- `app/sitemap.ts` — Next.js built-in sitemap enumerating `/`, `/books`, and all active book detail pages (`deletedAt: null`).
- Semantic HTML (`<main>`, `<nav>`, `<article>`, `<section>`), `alt` text on all cover images.

### 7. Accessibility

- All interactive elements keyboard reachable; visible `focus-visible` ring (emerald).
- Form labels associated with inputs; error messages linked via `aria-describedby` (shadcn `Form` handles).
- Cart drawer / filter Sheet: focus trap + Esc to close (shadcn `Sheet` handles).
- Icon buttons have `aria-label` (e.g. "Add to cart", "Remove from cart", "Open cart").
- Color contrast for all badges meets WCAG AA (verify amber/rose/sky/emerald badge text on bg).
- Star rating input: keyboard operable (arrow keys to adjust half-steps), `role="slider"`, `aria-valuenow/min/max`.
- Status stepper: `aria-current="step"` on the active step.

### 8. Performance

- `next/image` for book covers (local uploads via `loader` or `unoptimized` for `/uploads/` if no optimizer; remote/optimized where applicable). `loading="lazy"` below the fold.
- TanStack Query `staleTime` tuning: books `60_000`, book detail `60_000`, orders `30_000`, admin orders `30_000` (poll 30s), reviews `30_000`.
- Code-split admin: admin route group is already separate; keep heavy admin-only deps (e.g. `bcryptjs`) server-only so they never ship to the client bundle.
- Avoid layout thrash: stable skeleton dimensions match final content.
- `prefetch` links to book detail from cards (Next `<Link>` default prefetch).

### 9. `formatNpr()` + `<Price>` everywhere

`lib/format.ts`:
```ts
export function formatNpr(n: number): string {
  return `Rs. ${n.toLocaleString("en-IN")}`
}
```

`components/price.tsx` renders `formatNpr(price)`; when `originalPrice` is provided and greater than price, renders struck-through original above the sale price. Applied on cards, detail, cart, checkout summary, order pages, admin tables — single source of truth for NPR formatting.

### 10. Rate limiting on `POST /api/orders`

Already implemented in P5 (`lib/rate-limit.ts`, in-memory IP limiter, 5/min). Verify the `429` response surfaces a clear toast on checkout and that the limiter key includes the IP. Document the single-instance limitation in README.

### 11. Typecheck + lint + build

```bash
pnpm lint
pnpm tsc --noEmit
pnpm build
```

Add to `package.json` scripts:
```json
{
  "scripts": {
    "typecheck": "tsc --noEmit",
    "build": "next build",
    "lint": "next lint"
  }
}
```

Fix all errors and warnings. No `any` without justification; all API responses typed via Prisma generated types.

### 12. README update

`README.md` documents:
- **Setup:** `pnpm install` → copy `.env.example` to `.env` → fill env (DATABASE_URL, JWT_SECRET, ADMIN_USERNAME, ADMIN_PASSWORD_HASH, payment + bank envs) → `pnpm prisma migrate dev` → `pnpm db:seed` → `pnpm tsx scripts/hash-password.ts <pw>` for the admin hash → `pnpm dev`.
- **Admin credentials:** username from `ADMIN_USERNAME`, password hashed into `ADMIN_PASSWORD_HASH`.
- **Payment env:** Khalti/eSewa sandbox creds + store bank details (see `05b-payments.md` env checklist).
- **Feature list:** browse/filter/search, detail with cover swipe, server-side cart, checkout with eSewa/Khalti/Bank/COD, order tracking, reviews, admin catalog + orders + reviews + dashboard.
- **Known limitations:** in-memory rate limiter (single instance), sandbox payment keys, valley-only delivery, no seller self-listing.

### 13. Final smoke test

**Customer flow (desktop + mobile):**
1. Home → browse → category card → `/books?stream=SCIENCE`.
2. Filter by class + subject + condition → results update (URL synced).
3. Search "physics" → results.
4. Open book detail → cover swipe front/back → add to cart → cart drawer opens + toast.
5. Update qty → remove an item → reload → cart persists (server-side via `cart_id` cookie).
6. `/checkout` → fill form (valley area + eSewa) → see delivery fee + total → submit.
7. eSewa/Khalti sandbox pay → success page (checkmark pop + estimated delivery).
8. `/track-order` → id + phone → lands on order page → status stepper.
9. Admin marks delivered → reload order page → "Rate your books" → submit 4.5-star review → book detail shows rating.
10. Out-of-stock: set stock 0 → checkout that book → 409 → item removed + toast.

**Admin flow:**
1. `/admin` → redirect to login → log in → dashboard.
2. Add a book (Science → Biology, Like New, originalPrice 700 → price 420) with front + back covers → appears on `/books`.
3. Edit price/stock → reflects on store.
4. Soft-delete → gone from store, still in orders → restore.
5. View orders → filter pending → update status through the lifecycle.
6. Mark a Bank Transfer order paid.
7. Cancel an order → stock restored.
8. Moderate a review (hide → delete).

**Cross-cutting:**
- Cart persistence across reload (server-side cart).
- Out-of-stock handling (409 + remove).
- Mobile + desktop layouts (filter Sheet, full-height cart, admin table scroll).
- `prefers-reduced-motion` (animations no-op).

## Deliverable

- Polished, responsive, accessible MVP with loading/empty/error states everywhere.
- Motion throughout (reduced-motion respected).
- SEO metadata + Product JSON-LD + sitemap + robots.
- `pnpm lint`, `pnpm tsc --noEmit`, `pnpm build` all pass clean.
- README documents setup, admin creds, payment env, features, limitations.
- Final smoke test passes on desktop + mobile.

## Verification

```bash
pnpm lint && pnpm typecheck && pnpm build
pnpm dev
# run the full customer + admin smoke test above
# check Lighthouse / a11y on a book detail page
# validate JSON-LD via Schema.org Rich Results Test
# verify robots.txt + /sitemap.xml render
```

## Out of scope (future phases)

- Seller/student self-listing + admin verification
- eSewa Intent API (mobile deep-link) — currently Epay web redirect only
- SMS/email order notifications
- Reviews notification to admin
- FAQ page
- Admin revenue chart / analytics
- Delivery rider tracking
- Wishlist
- Customer accounts
