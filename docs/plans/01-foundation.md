# P1 — Foundation & Tooling

**Goal:** Install every dependency the project needs, initialize Prisma and shadcn/ui, wire the TanStack Query provider and the zustand UI store, build the app shell (navbar + footer + route-group placeholders), and lay down design tokens in `globals.css`. After this phase, `pnpm dev` runs a styled empty app.

> See `00-overview.md` for the full decision list. Cart is server-side (P4) — zustand here is UI flags only.

## Tasks

### 1. Install runtime dependencies

```bash
pnpm add prisma @prisma/client zustand @tanstack/react-query @tanstack/react-query-devtools \
  react-hook-form zod @hookform/resolvers motion jose bcryptjs \
  hugeicons-react react-icons lucide-react
```

> `lucide-react` is a shadcn peer dep. `hugeicons-react` is the primary icon set for shop/marketing icons.

### 2. Install dev dependencies

```bash
pnpm add -D tsx @types/bcryptjs
```

`tsx` runs the Prisma seed script (`prisma/seed.ts`) directly from TypeScript.

### 3. Initialize Prisma

```bash
pnpm prisma init --datasource-provider sqlite
```

This creates `prisma/schema.prisma` and a `.env` with `DATABASE_URL="file:./dev.db"`. Models are defined in P2 (`02-data-layer.md`) — leave the schema empty for now.

### 4. Initialize shadcn/ui

```bash
pnpm dlx shadcn@latest init
```

Options to select:
- Style: **New York**
- Base color: **Slate**
- CSS variables: **yes**
- Tailwind config + `components.json` generated

### 5. Add shadcn components

All primitives needed across phases, added now so later phases don't block on the CLI:

```bash
pnpm dlx shadcn@latest add button input label select sheet dialog card badge \
  table form sonner dropdown-menu skeleton separator radio-group
```

### 6. TanStack Query provider — `components/providers.tsx`

`"use client"` wrapper mounting `QueryClientProvider` + devtools (dev only). A single `QueryClient` is created with `useState` so it survives re-renders but is fresh per request on the server.

```tsx
"use client"

import { useState } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { ReactQueryDevtools } from "@tanstack/react-query-devtools"

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      })
  )

  return (
    <QueryClientProvider client={client}>
      {children}
      {process.env.NODE_ENV === "development" && <ReactQueryDevtools />}
    </QueryClientProvider>
  )
}
```

### 7. zustand UI store — `stores/use-ui-store.ts`

UI state ONLY. No books, no cart items, no prices. This is the entire contents of the store for the whole project.

```ts
import { create } from "zustand"

type UiState = {
  cartOpen: boolean
  filterOpen: boolean
  mobileMenuOpen: boolean
  quickViewBookId: string | null
  openCart: () => void
  closeCart: () => void
  setCartOpen: (open: boolean) => void
  openFilters: () => void
  closeFilters: () => void
  openMobileMenu: () => void
  closeMobileMenu: () => void
  setQuickViewBookId: (id: string | null) => void
}

export const useUiStore = create<UiState>((set) => ({
  cartOpen: false,
  filterOpen: false,
  mobileMenuOpen: false,
  quickViewBookId: null,
  openCart: () => set({ cartOpen: true }),
  closeCart: () => set({ cartOpen: false }),
  setCartOpen: (open) => set({ cartOpen: open }),
  openFilters: () => set({ filterOpen: true }),
  closeFilters: () => set({ filterOpen: false }),
  openMobileMenu: () => set({ mobileMenuOpen: true }),
  closeMobileMenu: () => set({ mobileMenuOpen: false }),
  setQuickViewBookId: (id) => set({ quickViewBookId: id }),
}))
```

### 8. App shell

#### `app/layout.tsx`

- Metadata: `title: "BooksBuy"`, description, Inter font via `next/font`
- Mount `<Providers>` wrapping `{children}`
- Mount `<Toaster />` (sonner) for toasts
- Render `<Navbar />` and `<Footer />` outside the route group so they wrap every shop page

#### `components/layout/navbar.tsx`

Top bar with:
- Logo "BooksBuy" (left) → `/`
- Links: Home, Books (→ `/books`)
- Search trigger (icon) → `/search`
- Cart icon with badge (count reads from `useCart().data` in P4; placeholder `0` for now)
- Admin link → `/admin`
- Mobile: hamburger toggling `mobileMenuOpen` from the UI store (shadcn `Sheet`)

The cart icon button calls `useUiStore.openCart()`. The cart drawer itself is built in P4.

#### `components/layout/footer.tsx`

Simple footer: brand line, quick links (Books, Returns, Track Order), "Delivery in Kathmandu Valley" note, copyright.

#### `components/layout/mobile-menu.tsx`

shadcn `Sheet` (left) driven by `mobileMenuOpen` from the UI store. Mirrors the navbar links.

### 9. Route group placeholders

Create empty placeholder pages so routes resolve during P1:

- `app/(shop)/page.tsx` — home (hero placeholder)
- `app/(shop)/books/page.tsx` — "Books coming soon"
- `app/(shop)/search/page.tsx`
- `app/(shop)/checkout/page.tsx`
- `app/(shop)/orders/[id]/page.tsx`
- `app/(shop)/my-orders/page.tsx`
- `app/(shop)/track-order/page.tsx`
- `app/(shop)/returns/page.tsx`
- `app/admin/login/page.tsx`
- `app/admin/page.tsx`

Each can render a `<SectionHeading>` placeholder for now.

### 10. Design tokens — `app/globals.css`

Tailwind v4 reads CSS variables. Add tokens for the near-white background, pure-white cards, soft-gray borders, emerald primary, and the three custom shadow tokens. These extend the shadcn Slate base.

```css
@import "tailwindcss";

@theme {
  --color-background: #fafafa;
  --color-card: #ffffff;
  --color-border: #e5e7eb;
  --color-primary: #059669;
  --color-primary-foreground: #ffffff;

  --shadow-book: 0 1px 2px 0 rgb(0 0 0 / 0.04), 0 4px 12px -2px rgb(0 0 0 / 0.08);
  --shadow-card: 0 1px 3px 0 rgb(0 0 0 / 0.06), 0 1px 2px -1px rgb(0 0 0 / 0.04);
  --shadow-lift: 0 8px 24px -6px rgb(0 0 0 / 0.12), 0 2px 6px -2px rgb(0 0 0 / 0.08);

  --radius-card: 0.75rem;
  --radius-button: 0.5rem;
  --radius-badge: 0.375rem;
}
```

Map these onto shadcn's `--background`, `--card`, `--border`, `--primary` tokens so all shadcn components inherit the look. Utility class helpers (added near the tokens):

```css
@layer utilities {
  .shadow-book { box-shadow: var(--shadow-book); }
  .shadow-card { box-shadow: var(--shadow-card); }
  .shadow-lift { box-shadow: var(--shadow-lift); }
  .rounded-card { border-radius: var(--radius-card); }
  .rounded-button { border-radius: var(--radius-button); }
  .rounded-badge { border-radius: var(--radius-badge); }
}
```

#### Badge color maps (used by `03-shop-books.md`)

| Badge | Token |
|---|---|
| Condition Like New | emerald |
| Condition Good | sky |
| Condition Used | amber |
| Condition Heavily Used | rose |
| Stream Science | sky |
| Stream Management | violet |
| Stream Humanities | amber |

### 11. Hugeicons setup

`hugeicons-react` is tree-shakeable; import icons by name where needed. No global config required. Example usage later: delivery truck, shield-check, cash (COD) for trust badges on the home page. Keep `lucide-react` for shadcn-internal icons only.

### 12. Env file — `.env`

```env
DATABASE_URL="file:./dev.db"

JWT_SECRET="replace-with-a-long-random-string-at-least-32-chars"
ADMIN_USERNAME="admin"
ADMIN_PASSWORD_HASH="generate-with-pnpm-tsxs-scripts-hash-password-in-P9"

KHALTI_SECRET_KEY=""
KHALTI_PUBLIC_KEY=""
KHALTI_BASE_URL="https://a.khalti.com/api/v2"

ESEWA_MERCHANT_CODE=""
ESEWA_SECRET=""
ESEWA_BASE_URL="https://esewa.com.np"

STORE_BANK_NAME=""
STORE_BANK_ACCOUNT_NAME=""
STORE_BANK_ACCOUNT_NUMBER=""
STORE_BANK_BRANCH=""
```

> The bank details power the Direct Bank Transfer payment option text shown at checkout (P5/P7). The Khalti/eSewa keys are used server-side in P7.

### 13. Env example — `.env.example`

Commit a redacted copy. `.env` stays gitignored (already in `.gitignore` from the scaffold).

```env
DATABASE_URL="file:./dev.db"

JWT_SECRET=""
ADMIN_USERNAME=""
ADMIN_PASSWORD_HASH=""

KHALTI_SECRET_KEY=""
KHALTI_PUBLIC_KEY=""
KHALTI_BASE_URL="https://a.khalti.com/api/v2"

ESEWA_MERCHANT_CODE=""
ESEWA_SECRET=""
ESEWA_BASE_URL="https://esewa.com.np"

STORE_BANK_NAME=""
STORE_BANK_ACCOUNT_NAME=""
STORE_BANK_ACCOUNT_NUMBER=""
STORE_BANK_BRANCH=""
```

### 14. Scripts in `package.json`

```json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint",
    "typecheck": "tsc --noEmit",
    "db:migrate": "prisma migrate dev",
    "db:seed": "prisma db seed",
    "db:studio": "prisma studio"
  }
}
```

The prisma seed config is added in P2 (`02-data-layer.md`).

## Deliverable

- `pnpm dev` runs; navbar + footer render; placeholder pages resolve for every route
- shadcn primitives + TanStack Query provider + sonner Toaster wired
- zustand UI store exists with the four flags
- Design tokens live in `globals.css`; app background is near-white, cards are white
- `.env` + `.env.example` present

## Verification

```bash
pnpm dev        # app loads at localhost:3000 with navbar + footer
pnpm lint       # no errors
pnpm typecheck  # no type errors
pnpm build      # builds clean
```

## Out of scope

- Prisma models, seed data, real pages, cart logic — those start in P2.
- Admin auth, payments, reviews — later phases (see `00-overview.md` plan index).
