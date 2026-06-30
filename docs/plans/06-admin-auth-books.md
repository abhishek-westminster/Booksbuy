# P6 — Admin Auth + Book CRUD + Image Upload

**Goal:** Build admin login (JWT cookie via jose), route protection via `middleware.ts`, admin book management (create / edit / soft-delete / restore), and front+back cover image upload to `/public/uploads`. Customers are guests; only the admin (env credentials) can manage catalog.

> **Depends on:** P2 (Prisma schema incl. `Book.deletedAt`, `bookType`, `originalPrice`, `frontCoverImage`, `backCoverImage`, `ratingSum`, `ratingCount`), P3 (Books API + listing + detail — admin mutations flow back into the public catalog). Payment + order plumbing is independent of this phase.

## Tasks

### 1. Auth utilities — `lib/auth.ts`

JWT signing/verification with `jose`. Password hashing with `bcryptjs`.

```ts
import { SignJWT, jwtVerify } from "jose"
import bcrypt from "bcryptjs"
import { cookies } from "next/headers"
import { NextRequest, NextResponse } from "next/server"

const COOKIE_NAME = "admin_token"
const ALG = "HS256"
const EXPIRY = "7d"

function secret(): Uint8Array {
  return new TextEncoder().encode(process.env.JWT_SECRET!)
}

export async function signAdminToken(): Promise<string> {
  return new SignJWT({ role: "admin", username: process.env.ADMIN_USERNAME })
    .setProtectedHeader({ alg: ALG })
    .setIssuedAt()
    .setExpirationTime(EXPIRY)
    .sign(secret())
}

export async function verifyAdminToken(token: string | undefined): Promise<boolean> {
  if (!token) return false
  try {
    const { payload } = await jwtVerify(token, secret())
    return payload.role === "admin"
  } catch {
    return false
  }
}

export async function isAuthenticated(): Promise<boolean> {
  const store = await cookies()
  return verifyAdminToken(store.get(COOKIE_NAME)?.value)
}

export async function setAuthCookie(response: NextResponse, token: string): Promise<NextResponse> {
  response.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  })
  return response
}

export function clearAuthCookie(response: NextResponse): NextResponse {
  response.cookies.set(COOKIE_NAME, "", { httpOnly: true, path: "/", maxAge: 0 })
  return response
}

export async function verifyCredentials(username: string, password: string): Promise<boolean> {
  const okUsername = username === process.env.ADMIN_USERNAME
  const okPassword = await bcrypt.compare(password, process.env.ADMIN_PASSWORD_HASH!)
  return okUsername && okPassword
}
```

Install: `pnpm add jose bcryptjs && pnpm add -D @types/bcryptjs`.

### 2. Env setup

`.env` / `.env.example`:
```
JWT_SECRET="<32+ random chars>"
ADMIN_USERNAME="admin"
ADMIN_PASSWORD_HASH="<bcrypt hash>"
```

### 3. Password hash script — `scripts/hash-password.ts`

```ts
import bcrypt from "bcryptjs"
import { readFileSync } from "fs"

const pw = process.argv[2] ?? readFileSync(0, "utf8").trim()
console.log(bcrypt.hashSync(pw, 10))
```

Run: `pnpm tsx scripts/hash-password.ts "mypassword"` → paste into `ADMIN_PASSWORD_HASH`.

### 4. Admin login API — `app/api/admin/login/route.ts`

```ts
import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { signAdminToken, setAuthCookie, verifyCredentials } from "@/lib/auth"

const loginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
})

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const parsed = loginSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 })
  const ok = await verifyCredentials(parsed.data.username, parsed.data.password)
  if (!ok) return NextResponse.json({ error: "Invalid username or password" }, { status: 401 })
  const token = await signAdminToken()
  return setAuthCookie(NextResponse.json({ ok: true }), token)
}
```

### 5. Admin logout API — `app/api/admin/logout/route.ts`

```ts
import { NextResponse } from "next/server"
import { clearAuthCookie } from "@/lib/auth"

export async function POST() {
  return clearAuthCookie(NextResponse.json({ ok: true }))
}
```

### 6. Middleware — `middleware.ts`

Guards `/admin/*` (redirect to `/admin/login`) and `/api/admin/*` (401), except `/admin/login` and `/api/admin/login`.

```ts
import { NextRequest, NextResponse } from "next/server"
import { jwtVerify } from "jose"

const COOKIE_NAME = "admin_token"

async function verified(token: string | undefined): Promise<boolean> {
  if (!token) return false
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(process.env.JWT_SECRET!))
    return payload.role === "admin"
  } catch {
    return false
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  const token = request.cookies.get(COOKIE_NAME)?.value
  const isAuthed = await verified(token)

  if (pathname.startsWith("/admin") && !pathname.startsWith("/admin/login")) {
    if (!isAuthed) return NextResponse.redirect(new URL("/admin/login", request.url))
  }
  if (pathname.startsWith("/api/admin") && !pathname.startsWith("/api/admin/login")) {
    if (!isAuthed) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  return NextResponse.next()
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*"],
}
```

> `jose` works in the Edge runtime; do the verify inline in middleware (don't import the full `lib/auth.ts` which pulls `next/headers` + `bcryptjs` — not Edge-safe).

### 7. Admin login page — `app/admin/login/page.tsx`

RHF + zod. On success → redirect `/admin/books`. Error toast on failure.

```tsx
"use client"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { toast } from "sonner"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"

const schema = z.object({
  username: z.string().min(1, "Username required"),
  password: z.string().min(1, "Password required"),
})

export default function AdminLoginPage() {
  const router = useRouter()
  const form = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { username: "", password: "" } })

  async function onSubmit(values: z.infer<typeof schema>) {
    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    })
    if (!res.ok) return toast.error("Invalid username or password")
    toast.success("Welcome back")
    router.push("/admin/books")
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)}>
        {/* username + password fields */}
        <Button type="submit" disabled={form.formState.isSubmitting}>Log in</Button>
      </form>
    </Form>
  )
}
```

### 8. Image upload API — `app/api/upload/route.ts`

Multipart upload, validates type + size, saves to `public/uploads/<cuid>.<ext>`, returns URL. Auth required (admin only).

```ts
import { NextRequest, NextResponse } from "next/server"
import { writeFile, mkdir } from "fs/promises"
import path from "path"
import { createId } from "@paralleldrive/cuid2"
import { isAuthenticated } from "@/lib/auth"

const ALLOWED = ["image/jpeg", "image/png", "image/webp"]
const MAX_BYTES = 4 * 1024 * 1024

export async function POST(request: NextRequest) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  const form = await request.formData()
  const file = form.get("file")
  if (!(file instanceof File)) return NextResponse.json({ error: "No file" }, { status: 400 })
  if (!ALLOWED.includes(file.type)) return NextResponse.json({ error: "Only jpg/png/webp" }, { status: 400 })
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "Max 4MB" }, { status: 400 })

  const ext = file.type.split("/")[1]
  const filename = `${createId()}.${ext}`
  const dir = path.join(process.cwd(), "public", "uploads")
  await mkdir(dir, { recursive: true })
  const buffer = Buffer.from(await file.arrayBuffer())
  await writeFile(path.join(dir, filename), buffer)
  return NextResponse.json({ url: `/uploads/${filename}` })
}
```

Install: `pnpm add @paralleldrive/cuid2`. Add `public/uploads/` to `.gitignore` (the directory is created at runtime; keep a `.gitkeep` if desired). Supports **front + back cover** uploads — the admin form sends two separate `file` fields (`frontCoverImage`, `backCoverImage`), each calling this endpoint (or a single call with multiple files — kept simple with one file per request for MVP).

### 9. Admin book API

#### `app/api/admin/books/route.ts` — `POST` create

```ts
import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { isAuthenticated } from "@/lib/auth"
import { bookCreateSchema } from "@/lib/validations/book"

export async function POST(request: NextRequest) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  const body = await request.json().catch(() => null)
  const parsed = bookCreateSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid book", issues: parsed.error.flatten() }, { status: 400 })
  }
  const data = parsed.data
  const book = await prisma.book.create({
    data: {
      ...data,
      originalPrice: data.originalPrice,
      price: data.price ?? Math.round(data.originalPrice * 0.6),
    },
  })
  return NextResponse.json({ book }, { status: 201 })
}
```

#### `app/api/admin/books/[id]/route.ts` — `PATCH` + `DELETE` (soft) + `POST` restore

```ts
import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { isAuthenticated } from "@/lib/auth"
import { bookUpdateSchema } from "@/lib/validations/book"

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!(await isAuthenticated())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const body = await request.json().catch(() => null)
  const parsed = bookUpdateSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: "Invalid", issues: parsed.error.flatten() }, { status: 400 })
  const book = await prisma.book.update({ where: { id }, data: parsed.data })
  return NextResponse.json({ book })
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!(await isAuthenticated())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  await prisma.book.update({ where: { id }, data: { deletedAt: new Date() } })
  return NextResponse.json({ ok: true })
}

export async function POST(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!(await isAuthenticated())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  await prisma.book.update({ where: { id }, data: { deletedAt: null } })
  return NextResponse.json({ ok: true })
}
```

**Soft delete:** sets `deletedAt` instead of removing the row. Public catalog queries (`lib/queries/book.ts`) filter `deletedAt: null`. Existing order/cart references keep working. Restore clears `deletedAt`.

### 10. Zod schema — `lib/validations/book.ts`

```ts
import { z } from "zod"

export const STREAM_SUBJECTS = {
  SCIENCE: ["ENGLISH", "NEPALI", "SOCIAL_STUDIES", "PHYSICS", "CHEMISTRY", "MATHEMATICS", "BIOLOGY", "COMPUTER_SCIENCE"],
  MANAGEMENT: ["ENGLISH", "NEPALI", "SOCIAL_STUDIES", "ACCOUNTANCY", "ECONOMICS", "BUSINESS_STUDIES", "BUSINESS_MATHEMATICS", "MARKETING", "COMPUTER_SCIENCE", "HOTEL_MANAGEMENT"],
  HUMANITIES: ["ENGLISH", "NEPALI", "SOCIAL_STUDIES", "ECONOMICS", "SOCIOLOGY", "PSYCHOLOGY", "POLITICAL_SCIENCE", "HISTORY", "GEOGRAPHY", "POPULATION_STUDIES", "COMPUTER_SCIENCE"],
} as const

export const bookBaseSchema = z.object({
  title: z.string().trim().min(1, "Title required"),
  author: z.string().trim().min(1, "Author required"),
  classGrade: z.enum(["ELEVEN", "TWELVE"]),
  stream: z.enum(["SCIENCE", "MANAGEMENT", "HUMANITIES"]),
  subject: z.enum([
    "ENGLISH", "NEPALI", "SOCIAL_STUDIES", "PHYSICS", "CHEMISTRY", "MATHEMATICS",
    "BIOLOGY", "COMPUTER_SCIENCE", "ACCOUNTANCY", "ECONOMICS", "BUSINESS_STUDIES",
    "BUSINESS_MATHEMATICS", "MARKETING", "HOTEL_MANAGEMENT", "SOCIOLOGY",
    "PSYCHOLOGY", "POLITICAL_SCIENCE", "HISTORY", "GEOGRAPHY", "POPULATION_STUDIES",
  ]),
  bookType: z.enum(["TEXTBOOK", "GUIDE", "SOLUTION", "OLD_IS_GOLD", "QUESTION_BANK", "PRACTICAL_BOOK", "NOTES"]),
  condition: z.enum(["LIKE_NEW", "GOOD", "USED", "HEAVILY_USED"]),
  originalPrice: z.number().int().min(1),
  price: z.number().int().min(1).optional(),
  stock: z.number().int().min(0),
  description: z.string().trim().max(2000).optional(),
  frontCoverImage: z.string().url().or(z.string().startsWith("/uploads/")).optional(),
  backCoverImage: z.string().url().or(z.string().startsWith("/uploads/")).optional(),
})

export const bookCreateSchema = bookBaseSchema.refine(
  (data) => (STREAM_SUBJECTS[data.stream] as readonly string[]).includes(data.subject),
  { message: "Subject not valid for this stream", path: ["subject"] },
)

export const bookUpdateSchema = bookBaseSchema.partial()
```

`price` is optional: if omitted, the API auto-calculates `Math.round(originalPrice * 0.6)` (60% of new = 40% off). Admin can override with a manual price.

### 11. Admin book list page — `app/admin/books/page.tsx`

Table columns: title, class, stream, subject, bookType, condition, price, originalPrice, stock, actions. "Add book" button → `/admin/books/new`. Delete = soft delete (confirmation `Dialog`). Restore option for soft-deleted books (toggle to show trashed).

| UI element | Behavior |
|---|---|
| Add book button | → `/admin/books/new` |
| Edit action | → `/admin/books/[id]/edit` |
| Delete action | `Dialog` confirm → `DELETE` (soft) → invalidate list |
| Show trashed toggle | lists `deletedAt != null`; Restore button → `POST /api/admin/books/[id]` |
| Stock ≤ 2 | row highlighted (low-stock) |

Uses TanStack Query `useBooks({ includeTrashed })` (admin variant) + `useMutation` for delete/restore.

### 12. Admin add book page — `app/admin/books/new/page.tsx`

RHF + zod form with:
- title, author, class (11/12), stream (Science/Management/Humanities)
- subject — **stream-dependent** via `STREAM_SUBJECTS` (re-renders options when stream changes)
- bookType, condition
- originalPrice (new price), price (auto-calc 60% toggle OR manual entry)
- stock, description
- frontCoverImage upload (file input → preview → upload on select → store returned URL in form state)
- backCoverImage upload (same flow)

Image preview uses `BookCoverPreview` (front/back swipe — opacity + translateX, no 3D; see P3). Submit → `POST /api/admin/books` → redirect to list on success + toast.

### 13. Admin edit book page — `app/admin/books/[id]/edit/page.tsx`

Same form prefilled via `useBook(id)`. Submit → `PATCH /api/admin/books/[id]`. "Back to books" link. Image fields show current cover with a "Replace" option.

### 14. TanStack Query hooks — `hooks/use-admin-books.ts`

```ts
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { Book } from "@prisma/client"
import type { bookCreateSchema, bookUpdateSchema } from "@/lib/validations/book"

export function useAdminBooks(includeTrashed = false) {
  return useQuery({
    queryKey: ["admin-books", includeTrashed],
    queryFn: async () => {
      const res = await fetch(`/api/admin/books?trashed=${includeTrashed ? 1 : 0}`)
      if (!res.ok) throw new Error("Failed")
      return (await res.json()).books as Book[]
    },
    staleTime: 30_000,
  })
}

export function useCreateBook() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: z.infer<typeof bookCreateSchema>) => {
      const res = await fetch("/api/admin/books", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) })
      if (!res.ok) throw (await res.json())
      return (await res.json()).book as Book
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-books"] }),
  })
}

export function useUpdateBook(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: z.infer<typeof bookUpdateSchema>) => {
      const res = await fetch(`/api/admin/books/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) })
      if (!res.ok) throw (await res.json())
      return (await res.json()).book as Book
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-books"] }); qc.invalidateQueries({ queryKey: ["book", id] }) },
  })
}

export function useSoftDeleteBook() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => fetch(`/api/admin/books/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-books"] }),
  })
}

export function useRestoreBook() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => fetch(`/api/admin/books/${id}`, { method: "POST" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-books"] }),
  })
}
```

### 15. Condition + bookType badges (shared)

| Condition | Color |
|---|---|
| LIKE_NEW | emerald |
| GOOD | sky |
| USED | amber |
| HEAVILY_USED | rose |

bookType shown as a neutral outline badge.

## Deliverable

- Admin can log in; protected routes redirect unauthenticated users to `/admin/login`; `/api/admin/*` returns 401.
- Admin can add, edit, soft-delete, and restore books with front + back cover image upload.
- Subject dropdown is constrained by the selected stream via `STREAM_SUBJECTS`.
- Price auto-calculates to 60% of `originalPrice` unless manually overridden.
- Customers see the updated catalog immediately (public queries filter `deletedAt: null`).
- Soft-deleted books remain referenced by existing orders/carts.

## Verification

```bash
pnpm tsx scripts/hash-password.ts "adminpass"   # copy hash into .env ADMIN_PASSWORD_HASH
pnpm dev
# /admin → redirected to /admin/login
# log in with env credentials → /admin/books
# add a book (Science → Physics, Like New, originalPrice 800) → price auto = 480 → appears on /books
# upload front + back cover → preview swipes → save
# edit price/stock → reflects on store
# soft-delete a book → gone from /books, still present in orders
# toggle "show trashed" → restore it → back on /books
pnpm lint && pnpm tsc --noEmit && pnpm build
```

## Out of scope (future)

- Seller self-listing + admin verification (future).
- Bulk book import (CSV).
- Per-image optimization pipeline beyond Next/Image.
