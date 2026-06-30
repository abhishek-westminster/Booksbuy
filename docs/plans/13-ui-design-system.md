# BooksBuy — UI / UX Design System

> The single source of truth for BooksBuy's look, feel, component inventory, tokens, signature interactions, page layouts, and the client-state split between TanStack Query and zustand. Read alongside `03` (books pages), `04`/`14` (cart), `05` (checkout), `07` (admin), and `15` (reviews).

## 1. Final UI Design Plan

### Direction

Neat, clean, lowkey, modern white-background store. The feeling we want: **trustworthy, simple, student-friendly, premium but not flashy.** Paper-like, calm, Apple-meets-bookstore. Explicitly **not** dark, not noisy, not colorful, not 3D, not glossy.

### Visual language

| Token | Value |
|---|---|
| Page background | near-white `#FAFAFA` (`bg-neutral-50`) |
| Cards / panels | pure white `bg-white` |
| Borders | light gray `border-neutral-200` |
| Shadows | soft, low-spread (see §3 tokens) |
| Card radius | `rounded-xl` (0.75rem) |
| Button radius | `rounded-lg` |
| Badge radius | `rounded-md` |
| Font | Inter (`font-sans`), display headings `font-display tracking-tight` |
| Body text | `text-neutral-900` headings, `text-neutral-700` body, `text-neutral-500` muted |
| Accent | one calm emerald — `emerald-600` (`--primary`) |
| Info | blue |
| Warning / stock | amber |
| Delete / cancel | rose |
| Spacing | generous — sections `py-16 md:py-24`, cards `p-5`, grids `gap-6` |
| Motion | motion.dev throughout (hover lift, cover swipe, drawer, stagger) |
| Icons | hugeicons-react for all icons |

### Mood in one line

Apple-meets-bookstore: paper, light, calm. One accent. Lots of air. Soft shadows. No chartjunk.

### Anti-patterns (do not ship)

Dark themes, neon gradients, 3D book flips, glassmorphism, drop shadows with hard edges, more than one accent color, dense tables on mobile, auto-playing carousels, spinner-only loading (use skeletons — see `08`).

---

## 2. Component Structure

Full inventory. Every component listed here must exist; nothing else should be invented ad-hoc.

```
components/
├─ ui/                      (shadcn primitives)
│  ├─ button.tsx
│  ├─ card.tsx
│  ├─ sheet.tsx
│  ├─ dialog.tsx
│  ├─ badge.tsx
│  ├─ input.tsx
│  ├─ form.tsx
│  ├─ separator.tsx
│  ├─ skeleton.tsx
│  ├─ label.tsx
│  ├─ select.tsx
│  ├─ radio-group.tsx
│  ├─ sonner.tsx            (toaster)
│  ├─ dropdown-menu.tsx
│  └─ table.tsx
├─ layout/
│  ├─ navbar.tsx
│  ├─ footer.tsx
│  └─ mobile-menu.tsx
├─ books/
│  ├─ book-cover-preview.tsx
│  ├─ book-card.tsx
│  ├─ book-grid.tsx
│  ├─ book-quick-view.tsx
│  ├─ condition-badge.tsx
│  ├─ stream-badge.tsx
│  ├─ class-badge.tsx
│  ├─ book-type-filter.tsx
│  ├─ price.tsx
│  └─ star-rating.tsx       (display only; input lives in reviews/)
├─ guided-flow/
│  ├─ class-panels.tsx
│  ├─ stream-panels.tsx
│  ├─ subject-panels.tsx
│  └─ flow-breadcrumb.tsx
├─ cart/
│  ├─ cart-drawer.tsx
│  ├─ cart-row.tsx
│  └─ cart-summary.tsx
├─ checkout/
│  ├─ checkout-form.tsx
│  ├─ delivery-fields.tsx
│  ├─ payment-options.tsx
│  └─ order-summary.tsx
├─ order/
│  ├─ order-success.tsx
│  └─ status-tracker.tsx
├─ home/
│  ├─ hero.tsx
│  ├─ class-cards.tsx
│  ├─ trust-badges.tsx
│  └─ recently-viewed-strip.tsx
├─ reviews/
│  ├─ star-rating-input.tsx
│  ├─ star-rating-display.tsx
│  ├─ review-form.tsx
│  ├─ review-list.tsx
│  └─ review-card.tsx
└─ shared/
   ├─ empty-state.tsx
   ├─ error-state.tsx
   └─ section-heading.tsx
```

### BookCoverPreview props

```ts
type BookCoverPreviewProps = {
  frontImage?: string
  backImage?: string
  title: string
  classLevel: "11" | "12"
  subject: string
  size?: "sm" | "md" | "lg"
  className?: string
}
```

- `sm` → max-w `[120px]`, used in cart rows and order summaries.
- `md` → max-w `[180px]`, used in `book-card` and `book-quick-view`.
- `lg` → max-w `[320px]`, used on the book detail page (§5).
- If both `frontImage` and `backImage` are omitted, render the placeholder cover (§4).
- See §4 for the swipe/lift animation spec.

### Badge component contract

A single `Badge` (shadcn) reused by `condition-badge`, `stream-badge`, `class-badge`. Each wrapper maps a domain value → `variant` + className. Color maps live in §3.

---

## 3. Tailwind Design Tokens / Classes

### CSS variables in `app/globals.css`

```css
:root {
  --background: 0 0% 99%;
  --card: 0 0% 100%;
  --foreground: 222 47% 11%;
  --muted: 215 16% 47%;
  --border: 240 6% 90%;
  --primary: 152 63% 33%;
  --radius: 0.75rem;
}
```

Map these into Tailwind v4 via `@theme` so `bg-background`, `text-foreground`, `border-border`, `bg-primary` resolve to the HSL channels above. `--primary` is emerald-600 (`#059669` ≈ `152 63% 33%`).

### Custom shadow tokens

```css
:root {
  --shadow-book: 0 1px 2px rgba(15, 23, 42, 0.06), 0 4px 12px rgba(15, 23, 42, 0.05);
  --shadow-card: 0 1px 3px rgba(15, 23, 42, 0.05), 0 1px 2px rgba(15, 23, 42, 0.04);
  --shadow-lift: 0 8px 24px rgba(15, 23, 42, 0.10), 0 2px 6px rgba(15, 23, 42, 0.06);
}
```

Expose as utilities (`shadow-book`, `shadow-card`, `shadow-lift`) in the Tailwind v4 `@theme` block.

### Reusable classes (in `globals.css` via `@layer components`)

```css
@layer components {
  .card {
    @apply bg-white border border-neutral-200 rounded-xl shadow-book;
  }
  .badge {
    @apply rounded-md px-2 py-0.5 text-xs font-medium;
  }
  .section {
    @apply py-16 md:py-24;
  }
  .container-page {
    @apply container mx-auto max-w-6xl px-4 md:px-6;
  }
}
```

### Hover lift (motion + Tailwind)

Cards lift on hover. Combine a Tailwind shadow transition with a motion `y` transform so the shadow and the translate animate together:

```tsx
<motion.div
  whileHover={{ y: -4 }}
  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
  className="card transition-shadow hover:shadow-lift"
>
  {/* card content */}
</motion.div>
```

### Badge color maps

**Condition badge** (`condition-badge.tsx`):

| Condition | Classes |
|---|---|
| Like New | `bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200` |
| Good | `bg-sky-50 text-sky-700 ring-1 ring-sky-200` |
| Used | `bg-amber-50 text-amber-700 ring-1 ring-amber-200` |
| Heavily Used | `bg-rose-50 text-rose-700 ring-1 ring-rose-200` |

**Stream badge** (`stream-badge.tsx`):

| Stream | Classes |
|---|---|
| Science | `bg-sky-50 text-sky-700 ring-1 ring-sky-200` |
| Management | `bg-violet-50 text-violet-700 ring-1 ring-violet-200` |
| Humanities | `bg-amber-50 text-amber-700 ring-1 ring-amber-200` |

**Order status badge** (`order/status-tracker.tsx`, admin tables in `07`):

| Status | Classes |
|---|---|
| Pending | `bg-amber-50 text-amber-700 ring-1 ring-amber-200` |
| Confirmed | `bg-blue-50 text-blue-700 ring-1 ring-blue-200` |
| Out for Delivery | `bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200` |
| Delivered | `bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200` |
| Cancelled | `bg-rose-50 text-rose-700 ring-1 ring-rose-200` |

**Payment status badge** (checkout/admin):

| Payment status | Classes |
|---|---|
| UNPAID | `bg-amber-50 text-amber-700 ring-1 ring-amber-200` |
| PAID | `bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200` |

### Typography

| Use | Classes |
|---|---|
| Display heading | `font-display tracking-tight text-neutral-900` |
| Body | `font-sans text-neutral-700` |
| Muted / meta | `text-neutral-500` |
| Price (selling) | `text-lg font-semibold text-neutral-900` |
| Price (original, struck) | `text-sm text-neutral-400 line-through` |

### Section + container

```tsx
<section className="section">
  <div className="container-page">
    {/* content */}
  </div>
</section>
```

---

## 4. BookCoverPreview Animation Approach

### Rule: no 3D flip

The cover preview is a **2D cover swipe**, not a 3D flip. Two images are stacked. On "show back", the front cover slides out to the left + fades, and the back cover slides in from the right + fades in. It reads as flipping through covers, without the complexity and jank of 3D transforms.

### Structure

```tsx
"use client"
import { useState } from "react"
import { motion, useReducedMotion } from "motion/react"

type Props = {
  frontImage?: string
  backImage?: string
  title: string
  classLevel: "11" | "12"
  subject: string
  size?: "sm" | "md" | "lg"
  className?: string
}

const EASE = [0.22, 1, 0.36, 1] as const
const TRANSITION = { duration: 0.4, ease: EASE }

export function BookCoverPreview({
  frontImage,
  backImage,
  title,
  classLevel,
  subject,
  size = "md",
  className,
}: Props) {
  const [showBack, setShowBack] = useState(false)
  const reduce = useReducedMotion()

  const sizeClass =
    size === "sm" ? "max-w-[120px]" : size === "lg" ? "max-w-[320px]" : "max-w-[180px]"

  const frontX = reduce ? 0 : showBack ? -24 : 0
  const backX = reduce ? 0 : showBack ? 0 : 24
  const frontOpacity = showBack ? 0 : 1
  const backOpacity = showBack ? 1 : 0

  return (
    <motion.div
      className={`relative aspect-[2/3] rounded-lg overflow-hidden shadow-book ${sizeClass} ${className ?? ""}`}
      whileHover={{ y: -4 }}
      transition={TRANSITION}
      onHoverStart={() => setShowBack(true)}
      onHoverEnd={() => setShowBack(false)}
      onClick={() => setShowBack((s) => !s)}
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      onDragEnd={(_, info) => {
        if (Math.abs(info.offset.x) > 40) setShowBack((s) => !s)
      }}
    >
      {frontImage ? (
        <motion.img
          src={frontImage}
          alt={`${title} front cover`}
          className="absolute inset-0 h-full w-full object-cover"
          animate={{ x: frontX, opacity: frontOpacity }}
          transition={TRANSITION}
        />
      ) : (
        <PlaceholderCover title={title} classLevel={classLevel} subject={subject} />
      )}

      {backImage && (
        <motion.img
          src={backImage}
          alt={`${title} back cover`}
          className="absolute inset-0 h-full w-full object-cover"
          animate={{ x: backX, opacity: backOpacity }}
          transition={TRANSITION}
        />
      )}
    </motion.div>
  )
}
```

### Behavior

- **Desktop:** `onHoverStart` → `showBack = true`, `onHoverEnd` → `false`.
- **Mobile/touch:** `onClick` toggles; `drag="x"` with `dragConstraints={{ left: 0, right: 0 }}` and `onDragEnd` threshold of **40px** toggles.
- **Transition:** `{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }` (the same easing used by the hover lift in §3).
- **Lift is separate from swipe:** the `whileHover={{ y: -4 }}` on the wrapper is the card lift; the inner image `x`/`opacity` is the swipe. They compose without conflict.
- **`useReducedMotion`:** when true, animate `opacity` only — no `x` slide. Set `frontX = 0` and `backX = 0` so it becomes a pure crossfade.

### Placeholder cover (no images)

When neither `frontImage` nor `backImage` is provided, render a generated SVG cover so every book has a visible spine:

- Solid `bg-neutral-50` background.
- Thin spine on the left: `w-1.5 bg-neutral-200`.
- Title centered, `text-neutral-700 font-display tracking-tight`.
- `classLevel` + `subject` labels above/below the title.
- A subject-colored accent bar (map subject → a hue, derived from the stream color in §3).
- The BooksBuy mark in the bottom corner.
- Still casts `shadow-book` (the wrapper already applies it).

The placeholder is a sibling of the `motion.img`s inside the same wrapper, so the lift + swipe container styling is identical whether or not real images exist.

### `size` prop scaling

`size` scales `max-w` (120 / 180 / 320 px) and the inner text sizes of the placeholder. The `aspect-[2/3]` ratio is fixed for all sizes.

---

## 5. Page-by-Page Layout

### Home — `app/(shop)/page.tsx`

- **Hero:** white background, large display heading "Buy affordable Grade 11/12 used books", subhead, primary CTA "Browse books" → `/books`. motion fade-in on scroll.
- **Class cards:** two large panels — Class 11 and Class 12 — each linking into the guided flow at step 1 (see Books below). Hover lift (§3).
- **Trust badges:** three items — Valley delivery, Secure checkout, Cash on delivery — with hugeicons, muted text.
- **Featured books strip:** horizontal scroll / grid of 4–8 `book-card`s.
- **Recently viewed strip:** reads a `recentlyViewed` cookie/local list; hidden when empty. Uses `book-card` size `sm`.

### Books (guided flow) — `app/(shop)/books/page.tsx`

URL-driven, four steps, motion transitions between steps:

1. **Breadcrumb:** `Books › Class 11 › Science › Physics` (`flow-breadcrumb`), each crumb links back to that step.
2. **Step 1 — class:** two cards (11 / 12).
3. **Step 2 — stream:** three cards (Science / Management / Humanities) with stream badges (§3).
4. **Step 3 — subject:** subject cards, **dependent on the chosen stream** (see taxonomy in `00`/`14` — common subjects English/Nepali/Social Studies appear in all three streams).
5. **Step 4 — books grid:** `book-grid` of matching books + `book-type-filter` chips (Textbook, Guide, Solution, Old Is Gold, Question Bank, Practical Book, Notes).
6. **URL syncs** at every step (`?class=11&stream=SCIENCE&subject=PHYSICS&bookType=GUIDE`). Changing a filter changes the TanStack Query key (§6) → automatic refetch.
7. **Empty states** per step (no subjects? no books? → `shared/empty-state`).

### Book detail — `app/(shop)/books/[id]/page.tsx`

Two-column on `md+`, stacked on mobile.

- **Left:** large `BookCoverPreview` size `lg`.
- **Right:**
  - Title (display), author (muted).
  - Badges: class, stream, subject, condition, bookType.
  - **Price block:** selling price (`price`), struck-through `originalPrice`, and a "40% off" pill. Pricing rule: `price = originalPrice * 0.6` (40% off) — see `00`.
  - Stock indicator ("In stock: 5" / "Out of stock" amber).
  - Delivery info (valley ETA 2–3 business days, free over Rs.2000 — see `14`).
  - Quantity selector + **Add to cart** (emerald-600 primary).
- **Below:**
  - Description (prose, `text-neutral-700`).
  - **Reviews:** average rating + count (`star-rating-display` from `15`), then `review-list` from `15`.
  - **Related books:** small `book-grid` (same subject for MVP; upgraded in `09` R15).

### Cart drawer — `components/cart/cart-drawer.tsx`

- shadcn `Sheet`, **right** side, `bg-white`, soft shadow, `w-full sm:max-w-md`.
- Reads `cartOpen` from the UI store (§6); Navbar cart button calls `openCart()`.
- **Rows** (`cart-row`): `BookCoverPreview` size `sm`, title, class/subject, price, quantity stepper (− / qty / +), trash icon (rose on hover).
- **Summary** (`cart-summary`): subtotal, delivery fee hint, Checkout button (emerald-600), "Continue shopping" closes drawer.
- **Empty state:** `shared/empty-state` "Your cart is empty" + browse CTA.
- motion layout animations on add/remove.

### Checkout — `app/(shop)/checkout/page.tsx`

Two-column on `lg`, stacked on mobile.

- **Left:**
  - `delivery-fields` (react-hook-form + zod, see `05`/`14`): name, phone, address, city (valley cities only), delivery option radios.
  - `payment-options`: radios for eSewa / Khalti / Bank Transfer / COD, each with a hugeicon.
- **Right:** `order-summary` sticky — items, subtotal, delivery fee, total, place-order button.
- Submit → `useCreateOrder` mutation (§6) → on success a motion transition into `order-success`.

### Order success — `app/(shop)/orders/[id]/page.tsx`

- Centered layout. motion checkmark pop (scale 0 → 1 with a subtle overshoot, `ease: [0.22,1,0.36,1]`).
- Order id, estimated delivery (from `14`), `status-tracker`.
- If `status === DELIVERED`: "Rate your books" → the `review-form` from `15`.

### Admin — `app/admin/*`

Sidebar layout (`app/admin/layout.tsx`): Dashboard, Books, Orders, Reviews, Logout.

- **Dashboard:** overview cards + recent orders + low-stock list (from `07`; revenue chart added in `09` R7).
- **Books:** shadcn `table` with cover thumb, title, class/stream/subject, condition, price, stock, edit/delete actions (`06`).
- **Orders:** `table` + detail view with status update control (`07`, `14`).
- **Reviews:** moderation `table` (`15`).
- Admin tables: horizontal scroll on mobile or card fallback (see `08`).

---

## 6. TanStack Query + Zustand Connection

### Principle

- **TanStack Query = all server state.** Books, cart, orders, reviews. Nothing server-derived lives in zustand.
- **zustand = UI state only.** `cartOpen`, `filterOpen`, `mobileMenuOpen`, `quickViewBookId`. **No** `books`, **no** `cart.items`.

### Cart is server-side (NOT zustand)

This is a deliberate change from the early `04` sketch. The cart lives on the server, keyed by a `cart_id` cookie, and is read/mutated through TanStack Query. zustand only remembers whether the drawer is open.

### TanStack Query — book keys + hooks

```ts
export const bookKeys = {
  all: ["books"] as const,
  lists: () => [...bookKeys.all, "list"] as const,
  list: (filters: BookFilters) => [...bookKeys.lists(), filters] as const,
  details: () => [...bookKeys.all, "detail"] as const,
  detail: (id: string) => [...bookKeys.details(), id] as const,
  reviews: (bookId: string) => [...bookKeys.detail(bookId), "reviews"] as const,
}
```

```ts
export function useBooks(filters: BookFilters) {
  return useQuery({
    queryKey: bookKeys.list(filters),
    queryFn: () => api.get<BooksPage>("/api/books", { params: filters }),
    staleTime: 60_000,
  })
}

export function useBook(id: string) {
  return useQuery({
    queryKey: bookKeys.detail(id),
    queryFn: () => api.get<Book>(`/api/books/${id}`),
    staleTime: 60_000,
  })
}

export function useBookReviews(bookId: string) {
  return useQuery({
    queryKey: bookKeys.reviews(bookId),
    queryFn: () => api.get<ReviewsPage>(`/api/books/${bookId}/reviews`),
    staleTime: 60_000,
  })
}
```

Changing `class` / `stream` / `subject` / `bookType` in the guided flow (§5) produces a **new `filters` object → new queryKey → automatic refetch**. This is the whole reason filters live in URL + query key, not in zustand.

### TanStack Query — cart keys + hooks

```ts
export const cartKeys = {
  detail: () => ["cart"] as const,
}
```

```ts
export function useCart() {
  return useQuery({
    queryKey: cartKeys.detail(),
    queryFn: () => api.get<Cart>("/api/cart"),
    staleTime: 30_000,
  })
}

export function useAddToCart() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: { bookId: string; quantity: number }) =>
      api.post("/api/cart/items", input),
    onSuccess: () => qc.invalidateQueries({ queryKey: cartKeys.detail() }),
  })
}

export function useUpdateQty() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: { bookId: string; quantity: number }) =>
      api.patch("/api/cart/items", input),
    onSuccess: () => qc.invalidateQueries({ queryKey: cartKeys.detail() }),
  })
}

export function useRemoveFromCart() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (bookId: string) => api.delete(`/api/cart/items/${bookId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: cartKeys.detail() }),
  })
}
```

The server reads the `cart_id` cookie (set on first cart mutation) to scope the cart. No customer account required for the cart — matches the guest-first rule in `05`.

### TanStack Query — order + review hooks

```ts
export function useCreateOrder() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateOrderInput) => api.post<Order>("/api/orders", input),
    onSuccess: () => qc.invalidateQueries({ queryKey: cartKeys.detail() }),
  })
}

export function useOrder(id: string) {
  return useQuery({
    queryKey: ["orders", "detail", id] as const,
    queryFn: () => api.get<Order>(`/api/orders/${id}`),
    staleTime: 30_000,
  })
}

export function useOrdersByPhone(phone: string) {
  return useQuery({
    queryKey: ["orders", "by-phone", phone] as const,
    queryFn: () => api.get<Order[]>(`/api/orders?phone=${encodeURIComponent(phone)}`),
    enabled: !!phone,
    staleTime: 30_000,
  })
}

export function useCreateReview(orderId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: ReviewInput) =>
      api.post(`/api/orders/${orderId}/reviews`, input),
    onSuccess: (_data, input) => {
      qc.invalidateQueries({ queryKey: bookKeys.reviews(input.bookId) })
      qc.invalidateQueries({ queryKey: bookKeys.detail(input.bookId) })
    },
  })
}
```

`staleTime`: **60s** for books/reviews, **30s** for orders/cart (orders change more often once placed — see `14`).

### zustand — UI store ONLY

`stores/use-ui-store.ts`:

```ts
import { create } from "zustand"

type UiState = {
  cartOpen: boolean
  filterOpen: boolean
  mobileMenuOpen: boolean
  quickViewBookId: string | null
  openCart: () => void
  closeCart: () => void
  toggleCart: () => void
  openFilters: () => void
  closeFilters: () => void
  toggleFilters: () => void
  openMobileMenu: () => void
  closeMobileMenu: () => void
  toggleMobileMenu: () => void
  openQuickView: (id: string) => void
  closeQuickView: () => void
}

export const useUiStore = create<UiState>((set) => ({
  cartOpen: false,
  filterOpen: false,
  mobileMenuOpen: false,
  quickViewBookId: null,
  openCart: () => set({ cartOpen: true }),
  closeCart: () => set({ cartOpen: false }),
  toggleCart: () => set((s) => ({ cartOpen: !s.cartOpen })),
  openFilters: () => set({ filterOpen: true }),
  closeFilters: () => set({ filterOpen: false }),
  toggleFilters: () => set((s) => ({ filterOpen: !s.filterOpen })),
  openMobileMenu: () => set({ mobileMenuOpen: true }),
  closeMobileMenu: () => set({ mobileMenuOpen: false }),
  toggleMobileMenu: () => set((s) => ({ mobileMenuOpen: !s.mobileMenuOpen })),
  openQuickView: (id) => set({ quickViewBookId: id }),
  closeQuickView: () => set({ quickViewBookId: null }),
}))
```

**Hard rules for the UI store:**
- No `books` array. No `cart.items`. No server-derived fields. If a value can be invalidated/refetched, it belongs in TanStack Query.
- `BookCoverPreview` uses **local `useState`** for `showBack` (§4), not the global store — it's ephemeral per-instance UI state.
- The guided-flow step is **URL-derived** (§5), not stored.

### Navbar cart badge count (subscribed via query, not store)

```tsx
"use client"
import { useCart } from "@/hooks/use-cart"
import { useUiStore } from "@/stores/use-ui-store"

export function NavbarCartButton() {
  const { data } = useCart()
  const openCart = useUiStore((s) => s.openCart)
  const count = data?.items.reduce((n, i) => n + i.quantity, 0) ?? 0

  return (
    <button onClick={openCart} aria-label={`Cart, ${count} items`}>
      <CartIcon />
      {count > 0 && <span className="badge bg-emerald-600 text-white">{count}</span>}
    </button>
  )
}
```

The count is derived from the server cart via `useCart()`; clicking calls `openCart()` from the UI store; the drawer reads `cartOpen` from the same store. Three concerns, two stores, zero duplication.

### State ownership cheat sheet

| Concern | Owner | Where |
|---|---|---|
| Books list / detail | TanStack Query | `useBooks`, `useBook` |
| Book reviews | TanStack Query | `useBookReviews` |
| Cart contents + totals | TanStack Query (server, `cart_id` cookie) | `useCart` |
| Cart mutations | TanStack Query | `useAddToCart`, `useUpdateQty`, `useRemoveFromCart` |
| Orders | TanStack Query | `useOrder`, `useOrdersByPhone`, `useCreateOrder` |
| Reviews write | TanStack Query | `useCreateReview` |
| Cart drawer open? | zustand | `useUiStore.cartOpen` |
| Filters panel open? | zustand | `useUiStore.filterOpen` |
| Mobile menu open? | zustand | `useUiStore.mobileMenuOpen` |
| Quick-view book id | zustand | `useUiStore.quickViewBookId` |
| Active guided-flow step | URL (not store) | `useSearchParams` |
| BookCoverPreview showBack | local `useState` | inside the component |
