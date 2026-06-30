# P4 — Cart (Server-Side via TanStack Query + cart_id Cookie)

**Goal:** Implement a fully server-side cart. Reads come from `useQuery(["cart"])`; writes come from `useMutation` followed by `invalidateQueries(["cart"])`. Cart identity is a `cart_id` httpOnly cookie. The cart drawer is a shadcn `Sheet`; the only cart-related thing in zustand is the `cartOpen` flag. After this phase, adding books from cards/detail updates the server cart and the navbar badge, and the drawer shows live rows with quantity steppers.

> **This replaces the old zustand cart entirely.** Cart items are NEVER in zustand. zustand holds UI flags only — see `01-foundation.md` task 7.

## Architecture

```
Browser ──cookie cart_id──▶ API routes ──▶ Prisma (Cart / CartItem)
   ▲                              │
   │ useQuery(["cart"])           │
   └──── TanStack Query ◀─────────┘
        useMutation → invalidateQueries(["cart"])
```

There is no `Cart`/`CartItem` Prisma model in `02-data-layer.md` — the cart is persisted server-side but for this project we store cart rows in the database keyed by `cart_id`. Add the two models in this phase (migration) so the cart survives reloads and can be shared across devices via the cookie. If you prefer an ephemeral cart, the same API shape works with an in-memory map — but the DB approach is recommended so abandoned carts remain recoverable.

### Add to the Prisma schema (this phase)

```prisma
model Cart {
  id        String     @id @default(cuid())
  items     CartItem[]
  createdAt DateTime   @default(now())
  updatedAt DateTime   @updatedAt
}

model CartItem {
  id        String   @id @default(cuid())
  cartId    String
  cart      Cart     @relation(fields: [cartId], references: [id], onDelete: Cascade)
  bookId    String
  book      Book     @relation(fields: [bookId], references: [id])
  quantity  Int
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@unique([cartId, bookId])
}
```

Run `pnpm prisma migrate dev --name cart` after adding the models. Add `cartItems CartItem[]` relation to the existing `Book` model.

## Tasks

### 1. Cart cookie token — `lib/cart-token.ts`

`cart_id` is an httpOnly cookie. Get returns the existing id; `ensureCartId` creates one if missing (used by the create-cart route).

```ts
import { cookies } from "next/headers"

const CART_COOKIE = "cart_id"
const MAX_AGE = 60 * 60 * 24 * 30

export async function getCartId(): Promise<string | undefined> {
  const store = await cookies()
  return store.get(CART_COOKIE)?.value
}

export async function setCartId(id: string): Promise<void> {
  const store = await cookies()
  store.set(CART_COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: MAX_AGE,
    path: "/",
  })
}
```

### 2. Cart API

#### `app/api/cart/route.ts`

`GET /api/cart` — returns the cart with items + book details (excludes soft-deleted books). `POST /api/cart` — creates a new cart and sets the `cart_id` cookie.

```ts
import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getCartId, setCartId } from "@/lib/cart-token"

export async function GET() {
  const cartId = await getCartId()
  if (!cartId) return NextResponse.json({ id: null, items: [] })

  const cart = await prisma.cart.findUnique({
    where: { id: cartId },
    include: {
      items: {
        include: { book: true },
        orderBy: { createdAt: "asc" },
      },
    },
  })

  if (!cart) return NextResponse.json({ id: null, items: [] })
  const items = cart.items.filter((i) => i.book.deletedAt === null)
  return NextResponse.json({ id: cart.id, items })
}

export async function POST() {
  const cart = await prisma.cart.create({ data: {} })
  await setCartId(cart.id)
  return NextResponse.json({ id: cart.id, items: [] })
}
```

#### `app/api/cart/items/route.ts`

`POST /api/cart/items` — add `bookId` + `quantity`. Ensures a cart exists (creates + sets cookie if none). Clamps quantity to available stock. If the book is already in the cart, increments quantity (capped at stock). Returns the updated cart.

```ts
import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getCartId, setCartId } from "@/lib/cart-token"

export async function POST(request: Request) {
  const { bookId, quantity = 1 } = await request.json()

  const book = await prisma.book.findFirst({ where: { id: bookId, deletedAt: null } })
  if (!book) return NextResponse.json({ error: "Book not found" }, { status: 404 })

  let cartId = await getCartId()
  if (!cartId) {
    const cart = await prisma.cart.create({ data: {} })
    cartId = cart.id
    await setCartId(cartId)
  }

  const existing = await prisma.cartItem.findUnique({
    where: { cartId_bookId: { cartId, bookId } },
  })

  const requested = (existing?.quantity ?? 0) + quantity
  const clamped = Math.min(requested, book.stock)

  if (clamped <= 0) {
    return NextResponse.json({ error: "Out of stock" }, { status: 400 })
  }

  if (existing) {
    await prisma.cartItem.update({
      where: { id: existing.id },
      data: { quantity: clamped },
    })
  } else {
    await prisma.cartItem.create({
      data: { cartId, bookId, quantity: clamped },
    })
  }

  const cart = await prisma.cart.findUnique({
    where: { id: cartId },
    include: { items: { include: { book: true }, orderBy: { createdAt: "asc" } } },
  })
  return NextResponse.json(cart)
}
```

#### `app/api/cart/items/[id]/route.ts`

`PATCH /api/cart/items/[id]` — update quantity, clamp to `[1, maxStock]`; if quantity `0`, remove the item. `DELETE /api/cart/items/[id]` — remove the item.

```ts
import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getCartId } from "@/lib/cart-token"

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const cartId = await getCartId()
  if (!cartId) return NextResponse.json({ error: "No cart" }, { status: 404 })

  const { quantity } = await request.json()
  const item = await prisma.cartItem.findUnique({
    where: { id },
    include: { book: true },
  })
  if (!item || item.cartId !== cartId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 })
  }

  if (quantity <= 0) {
    await prisma.cartItem.delete({ where: { id } })
  } else {
    const clamped = Math.min(quantity, item.book.stock)
    await prisma.cartItem.update({ where: { id }, data: { quantity: clamped } })
  }

  const cart = await prisma.cart.findUnique({
    where: { id: cartId },
    include: { items: { include: { book: true }, orderBy: { createdAt: "asc" } } },
  })
  return NextResponse.json(cart)
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const cartId = await getCartId()
  if (!cartId) return NextResponse.json({ error: "No cart" }, { status: 404 })

  const item = await prisma.cartItem.findUnique({ where: { id } })
  if (!item || item.cartId !== cartId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 })
  }

  await prisma.cartItem.delete({ where: { id } })
  const cart = await prisma.cart.findUnique({
    where: { id: cartId },
    include: { items: { include: { book: true }, orderBy: { createdAt: "asc" } } },
  })
  return NextResponse.json(cart)
}
```

Every write endpoint returns the full updated cart so the mutation's `onSuccess` can either set the query data directly or just invalidate.

### 3. TanStack Query hooks — `hooks/use-cart.ts`

```ts
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

export const cartKeys = {
  all: ["cart"] as const,
}

type CartItem = {
  id: string
  bookId: string
  quantity: number
  book: {
    id: string
    title: string
    price: number
    originalPrice: number
    stock: number
    frontCoverImage?: string | null
    classGrade: string
    subject: string
  }
}

type Cart = { id: string | null; items: CartItem[] }

async function fetchCart(): Promise<Cart> {
  const res = await fetch("/api/cart")
  return res.json()
}

export function useCart() {
  return useQuery({ queryKey: cartKeys.all, queryFn: fetchCart })
}

export function useAddToCart() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ bookId, quantity = 1 }: { bookId: string; quantity?: number }) => {
      const res = await fetch("/api/cart/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookId, quantity }),
      })
      if (!res.ok) throw new Error("Could not add to cart")
      return res.json()
    },
    onSuccess: (cart) => {
      qc.setQueryData(cartKeys.all, cart)
      toast.success("Added to cart")
    },
  })
}

export function useUpdateQty() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, quantity }: { id: string; quantity: number }) => {
      const res = await fetch(`/api/cart/items/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quantity }),
      })
      return res.json()
    },
    onSuccess: (cart) => qc.setQueryData(cartKeys.all, cart),
  })
}

export function useRemoveFromCart() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await fetch(`/api/cart/items/${id}`, { method: "DELETE" })
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: cartKeys.all }),
  })
}
```

Selectors derived from the query data (used by the navbar badge and the cart summary):

```ts
export function useCartCount() {
  return useCart().data?.items.reduce((n, i) => n + i.quantity, 0) ?? 0
}

export function useCartSubtotal() {
  return useCart().data?.items.reduce((s, i) => s + i.quantity * i.book.price, 0) ?? 0
}
```

### 4. Navbar cart badge — `components/layout/navbar.tsx` (update)

The cart icon reads `useCartCount()`. Because the query is shared via the QueryClient, the badge stays in sync whenever any mutation invalidates `["cart"]`. Clicking the icon calls `useUiStore.openCart()`.

```tsx
"use client"

import { useCartCount } from "@/hooks/use-cart"
import { useUiStore } from "@/stores/use-ui-store"
import { ShoppingCart02Icon } from "hugeicons-react"

export function NavbarCart() {
  const count = useCartCount()
  const openCart = useUiStore((s) => s.openCart)
  return (
    <button onClick={openCart} aria-label="Open cart" className="relative">
      <ShoppingCart02Icon className="h-5 w-5" />
      {count > 0 && (
        <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-600 px-1 text-[10px] font-semibold text-white">
          {count}
        </span>
      )}
    </button>
  )
}
```

### 5. Cart drawer — `components/cart/cart-drawer.tsx`

shadcn `Sheet`, right side, white bg, soft shadow, `w-full sm:max-w-md`. Open state comes from `useUiStore.cartOpen` / `setCartOpen`.

- **Header:** "Your Cart" + close (X).
- **Rows** (`components/cart/cart-row.tsx`): small `BookCoverPreview` (size `sm`), title, class/subject, price, quantity stepper (− / qty / + using Hugeicons), trash remove. `motion` layout animations on add/remove (`layout` prop + `AnimatePresence`).
- **Summary** (`components/cart/cart-summary.tsx`): subtotal (`useCartSubtotal()`), delivery note ("Free delivery over Rs. 2000"), **Checkout** button → `/checkout`, **Continue shopping** closes the drawer.
- **Empty state:** "Your cart is empty" + "Browse books" CTA → `/books`, closes drawer.

```tsx
"use client"

import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { useUiStore } from "@/stores/use-ui-store"
import { useCart, useCartSubtotal } from "@/hooks/use-cart"
import { CartRow } from "./cart-row"
import { CartSummary } from "./cart-summary"
import { EmptyState } from "@/components/shared/empty-state"
import { formatNpr } from "@/lib/format"
import Link from "next/link"

export function CartDrawer() {
  const open = useUiStore((s) => s.cartOpen)
  const setCartOpen = useUiStore((s) => s.setCartOpen)
  const { data: cart, isPending } = useCart()
  const subtotal = useCartSubtotal()

  return (
    <Sheet open={open} onOpenChange={setCartOpen}>
      <SheetContent className="w-full sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Your Cart</SheetTitle>
        </SheetHeader>
        {isPending ? null : !cart?.items.length ? (
          <EmptyState
            title="Your cart is empty"
            description="Browse the catalog to find your books."
            action={<Link href="/books" onClick={() => setCartOpen(false)}>Browse books</Link>}
          />
        ) : (
          <div className="flex h-full flex-col">
            <div className="flex-1 space-y-4 overflow-y-auto">
              {cart.items.map((item) => (
                <CartRow key={item.id} item={item} />
              ))}
            </div>
            <CartSummary subtotal={subtotal} />
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}
```

#### `cart-row.tsx` — quantity stepper + remove

```tsx
"use client"

import { motion } from "motion/react"
import { useUpdateQty, useRemoveFromCart } from "@/hooks/use-cart"
import { MinusSignIcon, Add01Icon, Delete02Icon } from "hugeicons-react"
import { BookCoverPreview } from "@/components/books/book-cover-preview"
import { formatNpr } from "@/lib/format"
import type { ClassGrade, Subject } from "@prisma/client"

type Item = {
  id: string
  quantity: number
  book: {
    id: string
    title: string
    price: number
    stock: number
    frontCoverImage?: string | null
    classGrade: ClassGrade
    subject: Subject
  }
}

export function CartRow({ item }: { item: Item }) {
  const updateQty = useUpdateQty()
  const remove = useRemoveFromCart()
  const atMax = item.quantity >= item.book.stock

  return (
    <motion.div layout className="flex gap-3 rounded-card border border-neutral-200 p-3">
      <BookCoverPreview
        frontImage={item.book.frontCoverImage ?? undefined}
        title={item.book.title}
        classLevel={item.book.classGrade}
        subject={item.book.subject}
        size="sm"
      />
      <div className="flex flex-1 flex-col">
        <p className="text-sm font-medium leading-tight">{item.book.title}</p>
        <p className="text-xs text-neutral-500">{formatNpr(item.book.price)}</p>
        <div className="mt-auto flex items-center gap-2">
          <div className="flex items-center gap-1">
            <button
              aria-label="Decrease quantity"
              onClick={() => updateQty.mutate({ id: item.id, quantity: item.quantity - 1 })}
              className="rounded-button border border-neutral-200 p-1"
            >
              <MinusSignIcon className="h-3.5 w-3.5" />
            </button>
            <span className="w-6 text-center text-sm">{item.quantity}</span>
            <button
              aria-label="Increase quantity"
              disabled={atMax}
              onClick={() => updateQty.mutate({ id: item.id, quantity: item.quantity + 1 })}
              className="rounded-button border border-neutral-200 p-1 disabled:opacity-40"
            >
              <Add01Icon className="h-3.5 w-3.5" />
            </button>
          </div>
          <button
            aria-label="Remove item"
            onClick={() => remove.mutate(item.id)}
            className="ml-auto text-neutral-400 hover:text-rose-600"
          >
            <Delete02Icon className="h-4 w-4" />
          </button>
        </div>
      </div>
    </motion.div>
  )
}
```

### 6. UI store — `stores/use-ui-store.ts` (already created in P1)

Reminder: the store exposes `cartOpen`, `openCart()`, `closeCart()`, `setCartOpen(open)`. **That is all.** No cart items, no subtotal, no prices in zustand. Those come from `useCart()`.

### 7. Add to cart wiring

- **`book-card.tsx`** Add to cart button → `useAddToCart().mutate({ bookId, quantity: 1 })` + `useUiStore.openCart()`. Disabled when `stock === 0`. The mutation's `onSuccess` shows the sonner toast "Added to cart" and opens the drawer.
- **Book detail page** Add to cart → reads the qty selector value, calls `useAddToCart().mutate({ bookId, quantity })`, opens the drawer, pushes the book id to `useRecentlyViewed`.
- **`book-quick-view.tsx`** Add to cart → same as card.

```tsx
const add = useAddToCart()
const openCart = useUiStore((s) => s.openCart)

function handleAdd() {
  add.mutate(
    { bookId: book.id, quantity },
    { onSuccess: () => openCart() }
  )
}
```

### 8. Stock sync

When book data is fetched (listing/detail), compare each cart item's `quantity` against the fresh `book.stock`. If `cart qty > stock`, PATCH the item down to `stock` and toast a warning: "Stock changed — quantity adjusted."

```ts
useEffect(() => {
  if (!cart?.items || !book) return
  const item = cart.items.find((i) => i.bookId === book.id)
  if (item && item.quantity > book.stock) {
    updateQty.mutate({ id: item.id, quantity: book.stock })
    toast.warning("Stock changed — quantity adjusted.")
  }
}, [cart, book])
```

On the checkout page (P5), any item whose `book.stock` has dropped to `0` is flagged and the user is asked to remove it before continuing.

## Deliverable

- Add books to cart from cards, quick view, and detail page — drawer opens with a toast
- Cart drawer shows live rows with cover, title, price, qty stepper, remove
- Navbar badge reflects total item count (subscribed via the shared query)
- Quantity changes and removals update the server cart and re-render via `setQueryData`/`invalidateQueries`
- Cart persists across reload (server-side, keyed by `cart_id` cookie)

## Verification

```bash
pnpm prisma migrate dev --name cart
pnpm dev
# add a few books from /books grid + detail → drawer opens, toast shows
# change qty (−/+) → row updates; + capped at stock
# remove item → row animates out
# reload page → cart + badge persist
# check httpOnly cookie "cart_id" is set (browser devtools → Application → Cookies)
# add an out-of-stock book → button disabled
pnpm lint && pnpm typecheck && pnpm build
```

## Out of scope

- Checkout form + order creation (P5 — `05-checkout.md`). The Checkout button links to `/checkout` here; the real flow is wired in P5.
- Payments (P7 — `07-payments.md`).
