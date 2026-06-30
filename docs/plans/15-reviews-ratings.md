# BooksBuy — Reviews & Ratings

> The reviews/ratings subsystem for BooksBuy: data model, half-star precision, the input + display components, the review form on delivered orders, public review lists on book pages, admin moderation, and the TanStack Query hooks. Reviews are unlocked by the order lifecycle in `14` (only `DELIVERED` orders can be reviewed). UI components live under the component tree defined in `13`.

## 1. Data model

### Prisma `Review`

```prisma
model Review {
  id           String   @id @default(cuid())
  bookId       String
  book         Book     @relation(fields: [bookId], references: [id], onDelete: Cascade)
  orderId      String
  order        Order    @relation(fields: [orderId], references: [id], onDelete: Cascade)
  customerName String
  rating       Float
  text         String?
  hidden       Boolean  @default(false)
  createdAt    DateTime @default(now())

  @@unique([orderId, bookId])
}
```

- `@@unique([orderId, bookId])` enforces **one review per book per order** — a customer cannot review the same book twice from the same order.
- `onDelete: Cascade` on both relations: deleting a book or an order removes its reviews. (Hiding, not deletion, is the moderation tool — see §8.)
- `rating` is a `Float` to support half-stars (§3).
- `hidden` defaults to `false`; reviews are **public immediately** on creation. Admins can hide (§8), which excludes them from the public list and from the book's cached average (§2).

### Book cache fields (added to `Book`)

```prisma
model Book {
  ratingSum   Float    @default(0)
  ratingCount Int      @default(0)
  reviews     Review[]
}
```

- `ratingSum` + `ratingCount` are a **denormalized cache** of the public (non-hidden) average so book cards/lists don't need to aggregate reviews per row.
- `avg = ratingCount > 0 ? ratingSum / ratingCount : null`.
- Recomputed on every review create, hide/unhide, and delete (§2).

## 2. Book cache maintenance

All cache updates happen **inside the same transaction** as the review change, so the average is never stale relative to the reviews.

```ts
async function recomputeBookRating(tx: PrismaTransaction, bookId: string) {
  const agg = await tx.review.aggregate({
    where: { bookId, hidden: false },
    _sum: { rating: true },
    _count: true,
  })
  await tx.book.update({
    where: { id: bookId },
    data: {
      ratingSum: agg._sum.rating ?? 0,
      ratingCount: agg._count,
    },
  })
}
```

### On review create (`POST /api/orders/[id]/reviews`)

```ts
await prisma.$transaction(async (tx) => {
  for (const r of inputs) {
    await tx.review.create({ data: { ...r, orderId, hidden: false } })
  }
  const bookIds = Array.from(new Set(inputs.map((r) => r.bookId)))
  for (const bookId of bookIds) {
    await recomputeBookRating(tx, bookId)
  }
})
```

The form may submit multiple reviews at once (one per book in the order); each is created and the affected books' caches are recomputed in one transaction.

### On hide/unhide (`PATCH /api/admin/reviews/[id]`)

```ts
await prisma.$transaction(async (tx) => {
  const review = await tx.review.update({
    where: { id },
    data: { hidden: !current.hidden },
  })
  await recomputeBookRating(tx, review.bookId)
})
```

Hiding removes the review from `ratingSum`/`ratingCount`; unhiding adds it back.

### On delete (`DELETE /api/admin/reviews/[id]`)

```ts
await prisma.$transaction(async (tx) => {
  const review = await tx.review.delete({ where: { id } })
  await recomputeBookRating(tx, review.bookId)
})
```

## 3. Eligibility

A review is allowed **only when** the order's `status === "DELIVERED"` (the lifecycle gate from `14` §12).

Server checks on `POST /api/orders/[id]/reviews`:

1. Order exists and `status === "DELIVERED"` — else `409` ("Order not delivered yet").
2. Each `bookId` is present in the order's `OrderItem`s — else `400` ("Book not in this order").
3. No existing review for `(orderId, bookId)` — enforced by the unique constraint; return `409` on conflict.
4. `rating` passes the zod schema (§4).

Customers are identified by the order id (the "receipt token" from `05`/`14`); no account required. `customerName` is copied from the order's `customerName` so reviews show a name without exposing the phone.

## 4. Half-star precision

### Storage

`rating` is a `Float` constrained to the set `{0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0}`.

### Zod validation

```ts
import { z } from "zod"

export const reviewItemSchema = z.object({
  bookId: z.string().min(1, "Book is required"),
  rating: z
    .number()
    .min(0.5, "Rating must be at least 0.5")
    .max(5, "Rating cannot exceed 5")
    .multipleOf(0.5, "Rating must be a multiple of 0.5"),
  text: z.string().max(1000, "Keep it under 1000 characters").optional(),
})

export const reviewFormSchema = z.object({
  reviews: z.array(reviewItemSchema).min(1, "Review at least one book"),
})
```

The `.multipleOf(0.5)` rule rejects `4.3`, `3.7`, etc. on input. The **display** component (§6) supports any decimal because it renders the cached average.

## 5. Star rating INPUT component

`components/reviews/star-rating-input.tsx` — 10 half-star segments (5 stars × 2 halves). Mouse move detects which half the cursor is over; click commits the value.

### Interaction model

- 5 stars rendered in a row. Each star is split into a **left half** and a **right half** (two overlay hit areas).
- `onMouseMove` over a half: highlight up to that half (hover preview).
- `onClick` on a half: commit the value. Left half of star `i` (0-indexed) = `(i + 0.5)`; right half = `(i + 1)`. So the 10 segments map to `0.5 → 5.0` in 0.5 steps.
- `onMouseLeave`: hover resets to the committed `value`.
- **Touch support:** each half is a real button with `onTouchStart` → commit; mobile users tap a half to set it.
- Icons: hugeicons-react `StarIcon` outline (empty) and filled (highlight/commit).
- `aria-role="slider"`, `aria-valuemin={0.5}`, `aria-valuemax={5}`, `aria-valuenow={value}`, keyboard `←`/`→` adjusts by 0.5.

### Component

```tsx
"use client"
import { useRef, useState } from "react"
import { StarIcon } from "hugeicons-react"

type Props = {
  value: number
  onChange: (v: number) => void
  size?: number
  label?: string
}

export function StarRatingInput({ value, onChange, size = 32, label }: Props) {
  const [hover, setHover] = useState<number | null>(null)
  const display = hover ?? value
  const refs = useRef<(HTMLButtonElement | null)[]>([])

  return (
    <div
      className="inline-flex"
      role="slider"
      aria-label={label ?? "Rating"}
      aria-valuemin={0.5}
      aria-valuemax={5}
      aria-valuenow={value}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") onChange(Math.min(5, +(value + 0.5).toFixed(1)))
        if (e.key === "ArrowLeft") onChange(Math.max(0.5, +(value - 0.5).toFixed(1)))
      }}
    >
      {[0, 1, 2, 3, 4].map((star) => {
        const filled = display >= star + 1
        const half = !filled && display >= star + 0.5
        return (
          <div key={star} className="relative" style={{ width: size, height: size }}>
            <StarIcon size={size} className="text-neutral-200" />
            {(filled || half) && (
              <div
                className="absolute inset-0 overflow-hidden"
                style={{ width: filled ? "100%" : "50%" }}
              >
                <StarIcon size={size} type="solid" className="text-amber-400" />
              </div>
            )}
            <button
              ref={(el) => { refs.current[star * 2] = el }}
              className="absolute inset-y-0 left-0 w-1/2"
              aria-label={`${star + 0.5} stars`}
              onMouseMove={() => setHover(star + 0.5)}
              onClick={() => onChange(star + 0.5)}
              onTouchStart={() => onChange(star + 0.5)}
            />
            <button
              ref={(el) => { refs.current[star * 2 + 1] = el }}
              className="absolute inset-y-0 right-0 w-1/2"
              aria-label={`${star + 1} stars`}
              onMouseMove={() => setHover(star + 1)}
              onClick={() => onChange(star + 1)}
              onTouchStart={() => onChange(star + 1)}
            />
          </div>
        )
      })}
    </div>
  )
}
```

The two absolutely-positioned half-width `<button>`s are the hit areas; the visible fill is a clipped overlay on top of the outline star. Both empty and filled use the same hugeicons `StarIcon` so the geometry lines up exactly.

## 6. Star rating DISPLAY component

`components/reviews/star-rating-display.tsx` — a filled-star layer clipped to `(avg / 5) * 100%` over an empty-star layer. Supports **any** decimal average (e.g. `4.3`, `3.7`), not just half-steps.

```tsx
import { StarIcon } from "hugeicons-react"

type Props = {
  value: number
  count?: number
  size?: number
}

export function StarRatingDisplay({ value, count, size = 16 }: Props) {
  const pct = Math.max(0, Math.min(100, (value / 5) * 100))
  return (
    <div className="inline-flex items-center gap-1.5">
      <div className="relative inline-flex" style={{ width: size * 5, height: size }}>
        <div className="flex text-neutral-200">
          {[0, 1, 2, 3, 4].map((i) => (
            <StarIcon key={i} size={size} />
          ))}
        </div>
        <div
          className="absolute inset-0 flex overflow-hidden text-amber-400"
          style={{ width: `${pct}%` }}
        >
          {[0, 1, 2, 3, 4].map((i) => (
            <StarIcon key={i} size={size} type="solid" />
          ))}
        </div>
      </div>
      <span className="text-sm font-medium text-neutral-700">{value.toFixed(1)}</span>
      {count !== undefined && <span className="text-sm text-neutral-500">({count})</span>}
    </div>
  )
}
```

- The filled layer is `overflow-hidden` with `width: pct%`; the 5 solid stars inside it are clipped to exactly the average fraction.
- Shows the numeric average (`4.3`) and the count `(12)` when provided.
- Used on the book detail page (§7) and on `review-card` (§8).

## 7. Review form

`components/reviews/review-form.tsx` — rendered on `/orders/[id]` **only when `status === "DELIVERED"`** (the gate from `14` §12).

- Lists **each book in the order** with its `BookCoverPreview` (size `sm`, from `13`), title, and a `StarRatingInput` + optional `textarea` + submit.
- react-hook-form + `reviewFormSchema` (§4). The form is an array of `{ bookId, rating, text }`.
- Submit → `useCreateReview(orderId)` (§10) → `POST /api/orders/[id]/reviews`.
- On success: toast (sonner), invalidate `bookReviews` + `book` for each reviewed book (so the average updates), and show a "Thanks for your review" state per book (disable re-submitting that book, matching the unique constraint).
- On `409` (already reviewed): show "You already reviewed this book" on that row.
- motion stagger on the row entrance (uses the `13` §4 easing `[0.22, 1, 0.36, 1]`).

```tsx
"use client"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { reviewFormSchema, type ReviewFormValues } from "@/lib/validations/review"
import { useCreateReview } from "@/hooks/use-reviews"
import { StarRatingInput } from "./star-rating-input"

type Props = { orderId: string; items: { bookId: string; title: string; cover?: string }[] }

export function ReviewForm({ orderId, items }: Props) {
  const { register, handleSubmit, control, formState: { errors } } = useForm<ReviewFormValues>({
    resolver: zodResolver(reviewFormSchema),
    defaultValues: { reviews: items.map((i) => ({ bookId: i.bookId, rating: 0, text: "" })) },
  })
  const createReview = useCreateReview(orderId)

  return (
    <form onSubmit={handleSubmit((v) => createReview.mutate(v))}>
      {items.map((item, idx) => (
        <div key={item.bookId} className="card p-5">
          <h4 className="font-medium text-neutral-900">{item.title}</h4>
          <StarRatingInput
            value={0}
            onChange={(rating) => {
              const reviews = control._formValues.reviews
              reviews[idx].rating = rating
            }}
            label={`Rate ${item.title}`}
          />
          <textarea
            {...register(`reviews.${idx}.text`)}
            placeholder="Optional — tell others about the condition"
            className="mt-3 w-full rounded-lg border border-neutral-200 p-3 text-sm"
          />
        </div>
      ))}
      <button type="submit" disabled={createReview.isPending} className="btn-primary mt-4">
        Submit reviews
      </button>
    </form>
  )
}
```

## 8. Review list + card

`components/reviews/review-list.tsx` + `review-card.tsx` — on the book detail page (`03`/`13` §5).

### `review-list`

- `useBookReviews(bookId)` (§10) → `GET /api/books/[id]/reviews` (paginated, hidden excluded).
- Sorted **newest first** by `createdAt`.
- **Load more** button (not infinite scroll) — simple, accessible, no IntersectionObserver.
- Empty state: `shared/empty-state` "No reviews yet — be the first to review after buying" (only shown when `ratingCount === 0`).
- Shows the average at the top: `star-rating-display` with the book's cached `ratingSum/ratingCount`.

### `review-card`

- Reviewer name (`customerName`), `star-rating-display` (size 16, no count), date (`createdAt` formatted), text.
- No edit/delete on the public card — moderation is admin-only (§9).
- motion fade-in on mount (staggered by index).

## 9. Book card rating

`components/books/book-card.tsx` shows the average rating + count **only when `ratingCount > 0`**. There is no "0.0" placeholder and no empty stars on unrated books.

```tsx
{book.ratingCount > 0 && (
  <StarRatingDisplay
    value={book.ratingSum / book.ratingCount}
    count={book.ratingCount}
    size={14}
  />
)}
```

This reads the denormalized cache (§2) — no extra query per card. When `ratingCount === 0`, the row simply omits the rating.

## 10. API

### `POST /api/orders/[id]/reviews`

Create one or more reviews for a delivered order.

- **Auth:** identified by order id (the receipt token). Optionally verify phone match if `phone` is passed.
- **Body:** `ReviewFormValues` = `{ reviews: [{ bookId, rating, text? }] }`.
- **Checks (§3):** order `status === "DELIVERED"`, each `bookId` in order items, zod validation, unique constraint.
- **Writes (§2):** create reviews + recompute each affected book's cache in one `$transaction`.
- **Responses:** `201` on success; `409` if order not delivered or already reviewed; `400` on validation failure.

### `GET /api/books/[id]/reviews`

Public, paginated list of visible reviews.

- **Query:** `page`, `limit` (default 10, max 50).
- **Filter:** `hidden = false` only, sorted `createdAt desc`.
- **Response:** `{ data: Review[], total, page, hasMore }`.

### `GET /api/admin/reviews`

All reviews (including hidden), for moderation. Auth required (`verifyAdminToken` from `06`).

- **Query:** `hidden?`, `bookId?`, `page`, `limit`.
- **Response:** `{ data: (Review & { bookTitle, orderPhone? })[], total, page }`.

### `PATCH /api/admin/reviews/[id]`

Toggle `hidden`. Auth required.

- **Body:** `{ hidden: boolean }`.
- **Writes:** flip `hidden` + recompute the book's cache (§2).
- **Response:** `200` with the updated review.

### `DELETE /api/admin/reviews/[id]`

Delete a review. Auth required.

- **Writes:** delete + recompute the book's cache (§2).
- **Response:** `204`.

## 11. Admin moderation page

`app/admin/reviews/page.tsx` — a shadcn `table` (from `13`):

| Column | Content |
|---|---|
| Book | title (link to `/books/[id]`) |
| Reviewer | `customerName` |
| Rating | `star-rating-display` (size 14, no count) |
| Text | truncated, click to expand in a `Dialog` |
| Date | `createdAt` |
| Hidden | toggle (`PATCH`) — shows current state |
| Actions | delete (`DELETE`) with confirm `Dialog` |

- `useAdminReviews()` (§12) with filter by hidden state.
- Toggle and delete are `useMutation`s that invalidate `["admin","reviews"]` and, on the book detail side, `bookKeys.reviews(bookId)` + `bookKeys.detail(bookId)` so the public average updates immediately.
- **Public by default:** new reviews are visible immediately. The admin's job is reactive moderation (hide spam/abuse), not pre-approval.

## 12. TanStack Query hooks

`hooks/use-reviews.ts`:

```ts
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { bookKeys } from "./use-books"
import { api } from "@/lib/api"

export function useBookReviews(bookId: string, page = 1) {
  return useQuery({
    queryKey: [...bookKeys.reviews(bookId), page] as const,
    queryFn: () => api.get(`/api/books/${bookId}/reviews?page=${page}`),
    staleTime: 60_000,
  })
}

export function useCreateReview(orderId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: { reviews: { bookId: string; rating: number; text?: string }[] }) =>
      api.post(`/api/orders/${orderId}/reviews`, input),
    onSuccess: (_data, input) => {
      for (const r of input.reviews) {
        qc.invalidateQueries({ queryKey: bookKeys.reviews(r.bookId) })
        qc.invalidateQueries({ queryKey: bookKeys.detail(r.bookId) })
      }
    },
  })
}

export function useAdminReviews(params: { hidden?: boolean; page?: number }) {
  return useQuery({
    queryKey: ["admin", "reviews", params] as const,
    queryFn: () => api.get("/api/admin/reviews", { params }),
    staleTime: 30_000,
  })
}

export function useToggleReviewHidden() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, hidden }: { id: string; hidden: boolean }) =>
      api.patch(`/api/admin/reviews/${id}`, { hidden }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "reviews"] })
    },
  })
}

export function useDeleteReview() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.delete(`/api/admin/reviews/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "reviews"] })
    },
  })
}
```

- `useBookReviews` is keyed under `bookKeys.reviews(bookId)` so it lives with the book query tree (`13` §6).
- `useCreateReview` invalidates both the reviews list and the book detail (to refresh the cached average) for every reviewed book.
- Admin hooks live under the `["admin","reviews"]` namespace with `staleTime: 30s` (orders/admin cadence from `13` §6).

## 13. Seed

`prisma/seed.ts` (extends the seed from `02`) — add **2–3 sample reviews** on delivered sample orders so the UI has data out of the box:

- Create 1–2 sample orders with `status = DELIVERED` and `paymentStatus = PAID` (COD).
- For each, insert `Review` rows covering different ratings (e.g. `5.0`, `4.0`, `3.5`) and one with `hidden = false`.
- Run `recomputeBookRating` logic inline in the seed (or just set `ratingSum`/`ratingCount` directly) so the affected books show averages on first load.
- One review with `hidden = true` to demonstrate moderation in the admin UI.

## Deliverable

- `Review` model + `Book.ratingSum`/`ratingCount` cache, migrated and seeded.
- Half-star input (10 segments) + decimal display components.
- Review form on delivered orders; public review list on book detail.
- Book cards show average only when `ratingCount > 0`.
- Admin moderation table with hide toggle + delete.
- Full TanStack Query hook set with correct invalidation.

## Verification

```bash
pnpm prisma migrate dev --name reviews
pnpm db:seed
pnpm dev
# Book detail: a seeded book shows avg stars + count + review cards
# Book card: rated books show stars; unrated books show nothing (no 0.0)
# Place a COD order → admin marks DELIVERED → /orders/[id] shows "Rate your books"
# Submit a 4.5-star review → book detail average updates; re-submit same book → 409
# Admin /admin/reviews → toggle hidden → public list + book average update; delete → row gone, average updates
# Invalid rating: try 4.3 via API → 400 (multipleOf 0.5)
# Non-delivered order: try to review a CONFIRMED order → 409
pnpm lint && pnpm tsc --noEmit && pnpm build
```

## Out of scope (deferred to `09`)

- Reviews reminder notification (24h after delivery) → `09` R5.
- Review photos / condition evidence → not planned (condition photos are `09` R13, separate from reviews).
- Review upvotes / "helpful" → not in roadmap.
