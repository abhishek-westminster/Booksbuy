# P3 — Shop Books (API + Home + Guided Flow + Detail + Search)

**Goal:** Build the public books API, TanStack Query hooks, the home page, the `/books` guided drill-down (Class → Stream → Subject → grid), the book detail page with cover preview, the global search page, and all book/review components. After this phase the store is browseable end-to-end (cart wiring lands in P4).

> Guided flow replaces the old filter-sidebar listing. Students never face a wall of books — they drill down through clean panel cards. See `00-overview.md` for the design direction and `02-data-layer.md` for the schema/taxonomy.

## Tasks

### 1. Books API

#### `app/api/books/route.ts` — `GET /api/books`

List with query params: `classLevel`, `stream`, `subject`, `bookType`, `search`, `page`, `limit`. Returns `{ data, total, page, limit }`.

```ts
import { NextResponse } from "next/server"
import { getBooks } from "@/lib/queries/book"
import type { ClassGrade, Stream, Subject, BookType } from "@prisma/client"

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const data = await getBooks({
    classGrade: (searchParams.get("classLevel") as ClassGrade) || undefined,
    stream: (searchParams.get("stream") as Stream) || undefined,
    subject: (searchParams.get("subject") as Subject) || undefined,
    bookType: (searchParams.get("bookType") as BookType) || undefined,
    search: searchParams.get("search") || undefined,
    page: Number(searchParams.get("page")) || 1,
    limit: Number(searchParams.get("limit")) || 24,
  })
  return NextResponse.json(data)
}
```

#### `app/api/books/[id]/route.ts` — `GET /api/books/[id]`

Single book (404 if not found or soft-deleted).

```ts
import { NextResponse } from "next/server"
import { getBookById } from "@/lib/queries/book"

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const book = await getBookById(id)
  if (!book) return NextResponse.json({ error: "Not found" }, { status: 404 })
  return NextResponse.json(book)
}
```

#### `app/api/books/[id]/reviews/route.ts` — `GET /api/books/[id]/reviews`

Paginated public reviews (`hidden = false`), newest first.

```ts
import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { searchParams } = new URL(request.url)
  const page = Number(searchParams.get("page")) || 1
  const limit = Number(searchParams.get("limit")) || 10

  const [data, total] = await Promise.all([
    prisma.review.findMany({
      where: { bookId: id, hidden: false },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.review.count({ where: { bookId: id, hidden: false } }),
  ])
  return NextResponse.json({ data, total, page, limit })
}
```

### 2. TanStack Query keys + hooks — `hooks/use-books.ts`

A `bookKeys` factory keeps query keys consistent and invalidatable.

```ts
import { useQuery } from "@tanstack/react-query"
import type { ClassGrade, Stream, Subject, BookType } from "@prisma/client"

export const bookKeys = {
  all: ["books"] as const,
  list: (filters: {
    classLevel?: ClassGrade
    stream?: Stream
    subject?: Subject
    bookType?: BookType
    search?: string
  }) => ["books", "list", filters] as const,
  detail: (id: string) => ["books", "detail", id] as const,
  reviews: (bookId: string) => ["books", "reviews", bookId] as const,
}

export type BookListFilters = {
  classLevel?: ClassGrade
  stream?: Stream
  subject?: Subject
  bookType?: BookType
  search?: string
  page?: number
  limit?: number
}

async function fetchBooks(filters: BookListFilters) {
  const params = new URLSearchParams()
  if (filters.classLevel) params.set("classLevel", filters.classLevel)
  if (filters.stream) params.set("stream", filters.stream)
  if (filters.subject) params.set("subject", filters.subject)
  if (filters.bookType) params.set("bookType", filters.bookType)
  if (filters.search) params.set("search", filters.search)
  if (filters.page) params.set("page", String(filters.page))
  const res = await fetch(`/api/books?${params}`)
  return res.json()
}

export function useBooks(filters: BookListFilters) {
  return useQuery({
    queryKey: bookKeys.list(filters),
    queryFn: () => fetchBooks(filters),
    enabled: Boolean(filters.classLevel && filters.stream && filters.subject),
  })
}

export function useBook(id: string) {
  return useQuery({
    queryKey: bookKeys.detail(id),
    queryFn: async () => {
      const res = await fetch(`/api/books/${id}`)
      if (!res.ok) throw new Error("Book not found")
      return res.json()
    },
    enabled: Boolean(id),
  })
}

export function useBookReviews(bookId: string) {
  return useQuery({
    queryKey: bookKeys.reviews(bookId),
    queryFn: async () => {
      const res = await fetch(`/api/books/${bookId}/reviews`)
      return res.json()
    },
    enabled: Boolean(bookId),
  })
}
```

`useBooks` only fires once the guided flow has selected class + stream + subject — the grid query is gated until the user has drilled all the way down.

### 3. Home page — `app/(shop)/page.tsx`

White, calm, generous spacing (`py-16 md:py-24`).

- **Hero:** "Buy affordable Grade 11/12 used books" + subtext (40% off, Valley delivery) + CTA "Browse Books" → `/books`. `motion` fade-in on scroll.
- **Two class panels:** Class 11 and Class 12 cards → `/books?classLevel=11` / `?classLevel=12`. Built from `CLASS_GRADES`.
- **Trust badges:** delivery (truck icon), secure checkout (shield-check), COD + eSewa/Khalti (cash/wallet icons) — Hugeicons in a small strip.
- **Featured books strip:** 4–8 recent books via `useBooks({})` (ungated fetch variant) in a horizontal scroll/grid.
- **Recently viewed strip:** from `useRecentlyViewed()` (see task 7), max 8 book ids, shown only when non-empty.

### 4. `/books` guided flow — `app/(shop)/books/page.tsx`

A four-step drill-down. Every step syncs to URL search params so the flow is shareable and back-button friendly.

```
Step 1: Class panels (11, 12)
Step 2: Stream panels (Science, Management, Humanities)
Step 3: Subject panels (from STREAM_SUBJECTS[stream])
Step 4: Books grid + bookType filter chips
```

URL shape: `?classLevel=11&stream=SCIENCE&subject=PHYSICS&bookType=GUIDE`

- **Breadcrumb:** `Books › Class 11 › Science › Physics` (`components/guided-flow/flow-breadcrumb.tsx`). Each crumb is a link that pops back to that step by clearing downstream params.
- **Panel transitions:** `motion` crossfade + slide between steps. Class/stream/subject panels use staggered entrance.
- **Subject panels** are built from `STREAM_SUBJECTS[stream]`, labeled via `SUBJECT_LABELS`.
- **Grid:** once class + stream + subject are set, `useBooks` fires. `bookType` filter chips (`components/books/book-type-filter.tsx`) refine without re-drilling.
- **Empty states per step:** no books for this combination → friendly empty state with "Choose another subject" button.
- **Back button** at each step to return to the previous selection.
- **Never dump all books at once.** Without all three of class/stream/subject selected, the grid is not shown.

#### Guided flow components — `components/guided-flow/`

- `class-panels.tsx` — two large cards (Class 11 / 12), on click set `?classLevel=`.
- `stream-panels.tsx` — three cards (Science sky / Management violet / Humanities amber), on click set `?stream=`.
- `subject-panels.tsx` — grid of subject cards from `STREAM_SUBJECTS[stream]`, on click set `?subject=`.
- `flow-breadcrumb.tsx` — the breadcrumb above the grid.

Panel cards: white bg, `rounded-card`, `shadow-card`, hover `shadow-lift` + `motion whileHover y:-4`.

### 5. Book detail page — `app/(shop)/books/[id]/page.tsx`

Two-column layout on desktop, stacked on mobile.

**Left column — large `BookCoverPreview` (size `lg`):** front/back cover hover/swipe (see task 8).

**Right column:**
- Title + author
- Badge row: `class-badge` + `stream-badge` + `subject-badge` + `condition-badge`
- Price block: selling price (`formatNpr(price)`) + struck-through original (`formatNpr(originalPrice)`) + "40% off" tag
- Stock indicator ("In stock: 5" / "Out of stock")
- Delivery info: "Delivery in 2–3 business days (Kathmandu Valley)" with truck icon
- Quantity selector (1–stock) + **Add to cart** button (wired in P4; placeholder action here)
- Description

**Below:**
- **Reviews section:** average rating (`ratingSum / ratingCount`) + count, then `review-list` (reviewer name, stars, date, text). Empty state if none.
- **Related books:** `getRelatedBooks` → small grid of same-subject books.

**SEO:** `generateMetadata` from book title/description; Product JSON-LD (`08`/`15-seo.md`).

404 handling if book not found → `not-found.tsx`.

### 6. `/search` page — `app/(shop)/search/page.tsx`

Navbar search submits to `/search?q=...`. The page reads `q` from search params, calls `useBooks({ search: q })` (a separate ungated query variant that ignores the class/stream/subject gate), and renders a `book-grid`. Empty state: "No books match 'q' — try another title or author."

### 7. Recently viewed — `hooks/use-recently-viewed.ts`

localStorage, max 8 book ids, most-recent-first, deduped.

```ts
import { useEffect, useState, useCallback } from "react"

const KEY = "booksbuy-recent"
const MAX = 8

export function useRecentlyViewed() {
  const [ids, setIds] = useState<string[]>([])

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY)
      if (raw) setIds(JSON.parse(raw))
    } catch {}
  }, [])

  const push = useCallback((id: string) => {
    setIds((prev) => {
      const next = [id, ...prev.filter((x) => x !== id)].slice(0, MAX)
      try {
        localStorage.setItem(KEY, JSON.stringify(next))
      } catch {}
      return next
    })
  }, [])

  return { ids, push }
}
```

The book detail page calls `push(id)` on mount. The home page reads `ids` and fetches those books (skipping any that 404).

### 8. Book components — `components/books/`

#### `book-cover-preview.tsx` (★ key component)

Front/back cover swipe via opacity + translateX crossfade. **No 3D flip.**

**Props:** `frontImage?: string`, `backImage?: string`, `title: string`, `classLevel: ClassGrade`, `subject: Subject`, `size: "sm" | "md" | "lg"`.

**Animation spec:**
- Two images stacked absolutely.
- Front: when toggled, slides out left (`x: -40`) and fades (`opacity: 0`).
- Back: slides in from right (`x: 40 → 0`) and fades in (`opacity: 0 → 1`).
- Transition: `duration: 0.4, ease: [0.22, 1, 0.36, 1]`.
- Desktop: hover toggles front→back; mouse leave toggles back→front.
- Mobile: tap/drag toggles.
- `useReducedMotion` → opacity-only crossfade (no translate).
- `whileHover` lift: `y: -4` on the container (size `lg` on detail only).
- **Placeholder cover** (no `frontImage`): a generated SVG with the book title, `classLevel`, subject, a subject-colored spine, and the BooksBuy mark.

```tsx
"use client"

import { useState } from "react"
import { motion, useReducedMotion } from "motion/react"
import type { ClassGrade, Subject } from "@prisma/client"
import { subjectColor } from "@/lib/utils"

type Props = {
  frontImage?: string
  backImage?: string
  title: string
  classLevel: ClassGrade
  subject: Subject
  size?: "sm" | "md" | "lg"
}

const sizes = {
  sm: "w-24 h-36",
  md: "w-36 h-52",
  lg: "w-64 h-96",
}

export function BookCoverPreview({
  frontImage,
  backImage,
  title,
  classLevel,
  subject,
  size = "md",
}: Props) {
  const [showBack, setShowBack] = useState(false)
  const reduce = useReducedMotion()
  const color = subjectColor(subject)

  const slide = reduce ? 0 : 40
  const transition = { duration: 0.4, ease: [0.22, 1, 0.36, 1] as const }

  const Cover = ({ src }: { src?: string }) =>
    src ? (
      <img src={src} alt={title} className="h-full w-full rounded-card object-cover" loading="lazy" />
    ) : (
      <div
        className="flex h-full w-full flex-col justify-between rounded-card p-4"
        style={{ background: `linear-gradient(135deg, ${color}, #fff)` }}
      >
        <span className="text-xs font-medium text-white/90">BooksBuy</span>
        <div>
          <p className="text-sm font-semibold leading-tight text-neutral-900">{title}</p>
          <p className="mt-1 text-xs text-neutral-600">
            {classLevel === "ELEVEN" ? "Class 11" : "Class 12"} · {subject}
          </p>
        </div>
      </div>
    )

  return (
    <motion.div
      className={`relative ${sizes[size]} shrink-0 shadow-book ${size === "lg" ? "cursor-pointer" : ""}`}
      whileHover={size === "lg" ? { y: -4 } : undefined}
      onMouseEnter={() => size === "lg" && setShowBack(true)}
      onMouseLeave={() => size === "lg" && setShowBack(false)}
      onClick={() => size !== "lg" && setShowBack((v) => !v)}
    >
      <motion.div
        className="absolute inset-0"
        animate={{ x: showBack ? -slide : 0, opacity: showBack ? 0 : 1 }}
        transition={transition}
      >
        <Cover src={frontImage} />
      </motion.div>
      <motion.div
        className="absolute inset-0"
        animate={{ x: showBack ? 0 : slide, opacity: showBack ? 1 : 0 }}
        transition={transition}
      >
        <Cover src={backImage} />
      </motion.div>
    </motion.div>
  )
}
```

#### `book-card.tsx`

Card with: `BookCoverPreview` (size `md`), title, `class-badge` + `stream-badge`, subject label, `condition-badge`, price block (selling + struck original + "40% off"), stock status, **Add to cart** + **Quick view** buttons. Hover → `shadow-lift` + `whileHover y:-4`. Out-of-stock → "Out of stock" badge + disabled Add to cart.

#### `book-grid.tsx`

Responsive grid (`grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6`). `motion` staggered entrance via `staggerChildren`.

#### `book-quick-view.tsx`

shadcn `Dialog` triggered by Quick view. Sets `quickViewBookId` in the UI store; shows cover (size `md`), title, badges, price, short description, qty selector, Add to cart.

#### Badges

- `class-badge.tsx` — "Class 11" / "Class 12", neutral.
- `stream-badge.tsx` — Science → sky, Management → violet, Humanities → amber.
- `condition-badge.tsx` — Like New → emerald, Good → sky, Used → amber, Heavily Used → rose.

#### `book-type-filter.tsx`

Horizontal chips for the 7 `bookType` values. Selected chip = emerald fill; others = white with neutral border. Toggling updates the `bookType` URL param and refetches.

#### `price.tsx`

Renders `formatNpr(price)` bold + `formatNpr(originalPrice)` struck-through + a small "40% off" tag.

```tsx
import { formatNpr } from "@/lib/format"

export function Price({ price, originalPrice }: { price: number; originalPrice: number }) {
  return (
    <div className="flex items-baseline gap-2">
      <span className="text-lg font-semibold text-neutral-900">{formatNpr(price)}</span>
      <span className="text-sm text-neutral-400 line-through">{formatNpr(originalPrice)}</span>
      <span className="rounded-badge bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
        40% off
      </span>
    </div>
  )
}
```

### 9. `formatNpr` — `lib/format.ts`

```ts
export function formatNpr(amount: number): string {
  return `Rs. ${amount.toLocaleString("en-IN")}`
}
```

### 10. `star-rating.tsx` — `components/reviews/`

Half-star precision. Display mode (read-only) and input mode (for the review form in P8). Renders full/half/empty stars from the `rating` Float.

## Deliverable

- Home renders: hero, two class panels, trust badges, featured strip, recently viewed strip (after visiting a detail page)
- `/books` guided flow works end-to-end: Class → Stream → Subject → grid, with `bookType` chips and URL sync
- `/books/[id]` shows full detail with cover preview, reviews, related books
- `/search?q=...` returns matching books
- All data flows through TanStack Query hooks with `bookKeys`

## Verification

```bash
pnpm dev
# / → hero + class panels + featured + recently viewed (after visiting a book)
# /books → pick Class 11 → Science → Physics → see grid → toggle bookType chips
# check URL syncs: ?classLevel=11&stream=SCIENCE&subject=PHYSICS&bookType=GUIDE
# reload → same step restored from URL
# /books/<id> → hover/tap cover (front→back swipe, no 3D) → see reviews + related
# navbar search → /search?q=physics → results
pnpm lint && pnpm typecheck && pnpm build
```

## Out of scope

- Cart add/remove (P4 — `04-cart.md`). The Add to cart buttons are wired in P4.
- Checkout, orders, payments (P5–P7).
- Review submission form (P8 — `08-reviews.md`); this phase only *displays* reviews.
