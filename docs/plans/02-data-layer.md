# P2 — Data Layer (Prisma + SQLite + Seed)

**Goal:** Define the complete Prisma schema with every enum and model, run the migration, seed 20+ books across Class 11/12 × all three streams plus a few delivered orders with reviews, and ship the Prisma singleton + query helpers. After this phase the database is populated and `lib/queries/book.ts` is importable from server components and API routes.

> Decisions and taxonomy live in `00-overview.md`. Soft delete via `deletedAt`; rating cache via `ratingSum`/`ratingCount`; one review per book per order via `@@unique([orderId, bookId])`.

## Tasks

### 1. Prisma schema — `prisma/schema.prisma`

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")
}

enum ClassGrade {
  ELEVEN
  TWELVE
}

enum Stream {
  SCIENCE
  MANAGEMENT
  HUMANITIES
}

enum Subject {
  ENGLISH
  NEPALI
  SOCIAL_STUDIES
  PHYSICS
  CHEMISTRY
  MATHEMATICS
  BIOLOGY
  COMPUTER_SCIENCE
  ACCOUNTANCY
  ECONOMICS
  BUSINESS_STUDIES
  BUSINESS_MATHEMATICS
  MARKETING
  HOTEL_MANAGEMENT
  SOCIOLOGY
  PSYCHOLOGY
  POLITICAL_SCIENCE
  HISTORY
  GEOGRAPHY
  POPULATION_STUDIES
}

enum BookType {
  TEXTBOOK
  GUIDE
  SOLUTION
  OLD_IS_GOLD
  QUESTION_BANK
  PRACTICAL_BOOK
  NOTES
}

enum BookCondition {
  LIKE_NEW
  GOOD
  USED
  HEAVILY_USED
}

enum DeliveryOption {
  KATHMANDU_VALLEY
  PICKUP_LATER
}

enum PaymentOption {
  ESEWA
  KHALTI
  BANK_TRANSFER
  COD
}

enum PaymentStatus {
  UNPAID
  PAID
}

enum OrderStatus {
  PENDING
  CONFIRMED
  OUT_FOR_DELIVERY
  DELIVERED
  CANCELLED
}

model Book {
  id              String      @id @default(cuid())
  title           String
  author          String
  classGrade      ClassGrade
  stream          Stream
  subject         Subject
  bookType        BookType
  condition       BookCondition
  price           Int
  originalPrice   Int
  stock           Int         @default(1)
  frontCoverImage String?
  backCoverImage  String?
  description     String?
  deletedAt       DateTime?
  ratingSum       Float       @default(0)
  ratingCount     Int         @default(0)
  createdAt       DateTime    @default(now())
  updatedAt       DateTime    @updatedAt
  orderItems      OrderItem[]
  reviews         Review[]

  @@index([classGrade, stream, subject, bookType])
  @@index([deletedAt])
}

model Order {
  id              String         @id @default(cuid())
  customerName    String
  phone           String
  address         String
  cityArea        String
  deliveryOption  DeliveryOption
  paymentOption   PaymentOption
  paymentStatus   PaymentStatus  @default(UNPAID)
  status          OrderStatus    @default(PENDING)
  subtotal        Int
  deliveryFee     Int
  total           Int
  estimatedDelivery DateTime?
  transactionRef  String?
  items           OrderItem[]
  reviews         Review[]
  createdAt       DateTime       @default(now())
  updatedAt       DateTime       @updatedAt

  @@index([phone])
  @@index([status])
}

model OrderItem {
  id        String   @id @default(cuid())
  orderId   String
  order     Order    @relation(fields: [orderId], references: [id], onDelete: Cascade)
  bookId    String
  book      Book     @relation(fields: [bookId], references: [id])
  title     String
  price     Int
  quantity  Int
}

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
  @@index([bookId, hidden])
}
```

> SQLite does not enforce enums at the DB level, but Prisma validates them at the client layer — fine for this project.

#### Field reference — Book

| Field | Type | Notes |
|---|---|---|
| `price` | Int | Selling price (NPR, paise-free). 60% of `originalPrice`. |
| `originalPrice` | Int | New-book price; shown struck-through. |
| `frontCoverImage` / `backCoverImage` | String? | `/uploads/...` path or generated SVG path. |
| `deletedAt` | DateTime? | Soft delete; null = visible. |
| `ratingSum` / `ratingCount` | Float / Int | Cache for fast card display. Avg = `ratingSum / ratingCount`. |

#### Field reference — Order

| Field | Type | Notes |
|---|---|---|
| `cityArea` | String | One of the valley areas (or "OUT_OF_VALLEY"). |
| `subtotal` / `deliveryFee` / `total` | Int | All NPR. `total = subtotal + deliveryFee`. |
| `estimatedDelivery` | DateTime? | `createdAt + 2–3 business days`, skip weekends. |
| `transactionRef` | String? | Khalti `pidx` / eSewa transaction code. |

#### Field reference — Review

| Field | Type | Notes |
|---|---|---|
| `rating` | Float | `0.5`–`5.0`, half-star precision. |
| `hidden` | Boolean | Admin moderation; hidden reviews excluded from public list + cache. |
| `@@unique([orderId, bookId])` | — | One review per book per order. |

### 2. Run migration

```bash
pnpm prisma migrate dev --name init
pnpm prisma generate
```

### 3. Prisma client singleton — `lib/prisma.ts`

Avoid exhausting connections during Next.js hot reload by reusing the client across imports in dev.

```ts
import { PrismaClient } from "@prisma/client"

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
  })

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma
```

### 4. Taxonomy constants — `lib/constants/taxonomy.ts`

The `STREAM_SUBJECTS` map drives the guided flow subject panels. Common subjects (English, Nepali, Social Studies) appear in all three streams.

```ts
import { Subject, Stream, ClassGrade, BookType, BookCondition } from "@prisma/client"

export const CLASS_GRADES: { value: ClassGrade; label: string }[] = [
  { value: "ELEVEN", label: "Class 11" },
  { value: "TWELVE", label: "Class 12" },
]

export const STREAMS: { value: Stream; label: string }[] = [
  { value: "SCIENCE", label: "Science" },
  { value: "MANAGEMENT", label: "Management" },
  { value: "HUMANITIES", label: "Humanities" },
]

export const COMMON_SUBJECTS: Subject[] = ["ENGLISH", "NEPALI", "SOCIAL_STUDIES"]

export const STREAM_SUBJECTS: Record<Stream, Subject[]> = {
  SCIENCE: [
    "ENGLISH",
    "NEPALI",
    "SOCIAL_STUDIES",
    "PHYSICS",
    "CHEMISTRY",
    "MATHEMATICS",
    "BIOLOGY",
    "COMPUTER_SCIENCE",
  ],
  MANAGEMENT: [
    "ENGLISH",
    "NEPALI",
    "SOCIAL_STUDIES",
    "ACCOUNTANCY",
    "ECONOMICS",
    "BUSINESS_STUDIES",
    "BUSINESS_MATHEMATICS",
    "MARKETING",
    "COMPUTER_SCIENCE",
    "HOTEL_MANAGEMENT",
  ],
  HUMANITIES: [
    "ENGLISH",
    "NEPALI",
    "SOCIAL_STUDIES",
    "ECONOMICS",
    "SOCIOLOGY",
    "PSYCHOLOGY",
    "POLITICAL_SCIENCE",
    "HISTORY",
    "GEOGRAPHY",
    "POPULATION_STUDIES",
    "COMPUTER_SCIENCE",
  ],
}

export const BOOK_TYPES: { value: BookType; label: string }[] = [
  { value: "TEXTBOOK", label: "Textbook" },
  { value: "GUIDE", label: "Guide" },
  { value: "SOLUTION", label: "Solution" },
  { value: "OLD_IS_GOLD", label: "Old Is Gold" },
  { value: "QUESTION_BANK", label: "Question Bank" },
  { value: "PRACTICAL_BOOK", label: "Practical Book" },
  { value: "NOTES", label: "Notes" },
]

export const CONDITIONS: { value: BookCondition; label: string }[] = [
  { value: "LIKE_NEW", label: "Like New" },
  { value: "GOOD", label: "Good" },
  { value: "USED", label: "Used" },
  { value: "HEAVILY_USED", label: "Heavily Used" },
]

export const SUBJECT_LABELS: Record<Subject, string> = {
  ENGLISH: "English",
  NEPALI: "Nepali",
  SOCIAL_STUDIES: "Social Studies / Life Skill",
  PHYSICS: "Physics",
  CHEMISTRY: "Chemistry",
  MATHEMATICS: "Mathematics",
  BIOLOGY: "Biology",
  COMPUTER_SCIENCE: "Computer Science",
  ACCOUNTANCY: "Accountancy",
  ECONOMICS: "Economics",
  BUSINESS_STUDIES: "Business Studies",
  BUSINESS_MATHEMATICS: "Business Mathematics",
  MARKETING: "Marketing",
  HOTEL_MANAGEMENT: "Hotel Management",
  SOCIOLOGY: "Sociology",
  PSYCHOLOGY: "Psychology",
  POLITICAL_SCIENCE: "Political Science",
  HISTORY: "History",
  GEOGRAPHY: "Geography",
  POPULATION_STUDIES: "Population Studies",
}
```

### 5. Delivery constants — `lib/constants/delivery.ts`

```ts
export const VALLEY_AREAS: string[] = [
  "Kathmandu",
  "Lalitpur",
  "Bhaktapur",
  "Kirtipur",
  "Madhyapur Thimi",
  "Budhanilkantha",
]

export const VALLEY_DELIVERY_FEE = 100
export const FREE_DELIVERY_THRESHOLD = 2000

export function computeDeliveryFee(
  deliveryOption: "KATHMANDU_VALLEY" | "PICKUP_LATER",
  subtotal: number
): number {
  if (deliveryOption === "PICKUP_LATER") return 0
  if (subtotal >= FREE_DELIVERY_THRESHOLD) return 0
  return VALLEY_DELIVERY_FEE
}

export function computeEstimatedDelivery(createdAt: Date): Date {
  const target = new Date(createdAt)
  let added = 0
  while (added < 3) {
    target.setDate(target.getDate() + 1)
    const day = target.getDay()
    if (day !== 0 && day !== 6) added++
  }
  return target
}
```

### 6. Query helpers — `lib/queries/book.ts`

Pure server-side helpers used by both Server Components and API routes. Soft-deleted books are always excluded.

```ts
import { prisma } from "@/lib/prisma"
import type { ClassGrade, Stream, Subject, BookType } from "@prisma/client"

export type BookFilters = {
  classGrade?: ClassGrade
  stream?: Stream
  subject?: Subject
  bookType?: BookType
  search?: string
  page?: number
  limit?: number
}

export async function getBooks(filters: BookFilters = {}) {
  const {
    classGrade,
    stream,
    subject,
    bookType,
    search,
    page = 1,
    limit = 24,
  } = filters

  const where = {
    deletedAt: null,
    ...(classGrade ? { classGrade } : {}),
    ...(stream ? { stream } : {}),
    ...(subject ? { subject } : {}),
    ...(bookType ? { bookType } : {}),
    ...(search
      ? {
          OR: [
            { title: { contains: search } },
            { author: { contains: search } },
          ],
        }
      : {}),
  }

  const [data, total] = await Promise.all([
    prisma.book.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.book.count({ where }),
  ])

  return { data, total, page, limit }
}

export async function getBookById(id: string) {
  return prisma.book.findFirst({
    where: { id, deletedAt: null },
    include: {
      reviews: {
        where: { hidden: false },
        orderBy: { createdAt: "desc" },
      },
    },
  })
}

export async function getRelatedBooks(book: {
  id: string
  classGrade: ClassGrade
  stream: Stream
  subject: Subject
}) {
  return prisma.book.findMany({
    where: {
      deletedAt: null,
      id: { not: book.id },
      classGrade: book.classGrade,
      stream: book.stream,
      subject: book.subject,
    },
    take: 6,
    orderBy: { createdAt: "desc" },
  })
}
```

### 7. Seed script — `prisma/seed.ts`

Run with `tsx`. Seeds 20+ books across Class 11/12 × Science/Management/Humanities, every `bookType`, every `condition`, varied stock (some 0), and generated SVG cover paths. Then seeds 2–3 delivered orders with reviews.

```ts
import { PrismaClient } from "@prisma/client"
import { computeDeliveryFee, computeEstimatedDelivery } from "../src/lib/constants/delivery"

const prisma = new PrismaClient()

type SeedBook = {
  title: string
  author: string
  classGrade: "ELEVEN" | "TWELVE"
  stream: "SCIENCE" | "MANAGEMENT" | "HUMANITIES"
  subject: string
  bookType: string
  condition: string
  originalPrice: number
  stock: number
}

function cover(subject: string, stream: string) {
  return `/uploads/covers/${stream.toLowerCase()}-${subject.toLowerCase()}.svg`
}

function selling(original: number) {
  return Math.round((original * 60) / 100)
}

const books: SeedBook[] = [
  { title: "Principles of Physics XI", author: "Surya Bhattarai", classGrade: "ELEVEN", stream: "SCIENCE", subject: "PHYSICS", bookType: "TEXTBOOK", condition: "GOOD", originalPrice: 900, stock: 5 },
  { title: "Physics XI Guide", author: "Einstein Series", classGrade: "ELEVEN", stream: "SCIENCE", subject: "PHYSICS", bookType: "GUIDE", condition: "LIKE_NEW", originalPrice: 700, stock: 3 },
  { title: "Physics XI Solutions", author: "CDC", classGrade: "ELEVEN", stream: "SCIENCE", subject: "PHYSICS", bookType: "SOLUTION", condition: "USED", originalPrice: 600, stock: 2 },
  { title: "Chemistry XI", author: "CDC", classGrade: "ELEVEN", stream: "SCIENCE", subject: "CHEMISTRY", bookType: "TEXTBOOK", condition: "GOOD", originalPrice: 800, stock: 4 },
  { title: "Old Is Gold Chemistry XI", author: "Old Is Gold", classGrade: "ELEVEN", stream: "SCIENCE", subject: "CHEMISTRY", bookType: "OLD_IS_GOLD", condition: "USED", originalPrice: 1200, stock: 0 },
  { title: "Mathematics XI", author: "CDC", classGrade: "ELEVEN", stream: "SCIENCE", subject: "MATHEMATICS", bookType: "TEXTBOOK", condition: "LIKE_NEW", originalPrice: 700, stock: 6 },
  { title: "Math XI Question Bank", author: "HSEB", classGrade: "ELEVEN", stream: "SCIENCE", subject: "MATHEMATICS", bookType: "QUESTION_BANK", condition: "USED", originalPrice: 650, stock: 2 },
  { title: "Biology XI", author: "CDC", classGrade: "ELEVEN", stream: "SCIENCE", subject: "BIOLOGY", bookType: "TEXTBOOK", condition: "HEAVILY_USED", originalPrice: 950, stock: 1 },
  { title: "Biology Practical Notebook", author: "Local", classGrade: "ELEVEN", stream: "SCIENCE", subject: "BIOLOGY", bookType: "PRACTICAL_BOOK", condition: "GOOD", originalPrice: 400, stock: 8 },
  { title: "Computer Science XII", author: "CDC", classGrade: "TWELVE", stream: "SCIENCE", subject: "COMPUTER_SCIENCE", bookType: "TEXTBOOK", condition: "LIKE_NEW", originalPrice: 800, stock: 5 },
  { title: "English XII Notes", author: "Build Up", classGrade: "TWELVE", stream: "SCIENCE", subject: "ENGLISH", bookType: "NOTES", condition: "GOOD", originalPrice: 500, stock: 10 },
  { title: "Accountancy XI", author: "CDC", classGrade: "ELEVEN", stream: "MANAGEMENT", subject: "ACCOUNTANCY", bookType: "TEXTBOOK", condition: "GOOD", originalPrice: 750, stock: 4 },
  { title: "Accountancy XI Guide", author: "Surya", classGrade: "ELEVEN", stream: "MANAGEMENT", subject: "ACCOUNTANCY", bookType: "GUIDE", condition: "LIKE_NEW", originalPrice: 650, stock: 3 },
  { title: "Economics XII", author: "CDC", classGrade: "TWELVE", stream: "MANAGEMENT", subject: "ECONOMICS", bookType: "TEXTBOOK", condition: "USED", originalPrice: 600, stock: 2 },
  { title: "Business Studies XII", author: "CDC", classGrade: "TWELVE", stream: "MANAGEMENT", subject: "BUSINESS_STUDIES", bookType: "TEXTBOOK", condition: "GOOD", originalPrice: 700, stock: 5 },
  { title: "Business Mathematics XII", author: "CDC", classGrade: "TWELVE", stream: "MANAGEMENT", subject: "BUSINESS_MATHEMATICS", bookType: "TEXTBOOK", condition: "LIKE_NEW", originalPrice: 550, stock: 4 },
  { title: "Marketing XII Solutions", author: "Surya", classGrade: "TWELVE", stream: "MANAGEMENT", subject: "MARKETING", bookType: "SOLUTION", condition: "USED", originalPrice: 500, stock: 2 },
  { title: "Hotel Management XI", author: "CDC", classGrade: "ELEVEN", stream: "MANAGEMENT", subject: "HOTEL_MANAGEMENT", bookType: "TEXTBOOK", condition: "GOOD", originalPrice: 600, stock: 3 },
  { title: "Sociology XI", author: "CDC", classGrade: "ELEVEN", stream: "HUMANITIES", subject: "SOCIOLOGY", bookType: "TEXTBOOK", condition: "LIKE_NEW", originalPrice: 500, stock: 5 },
  { title: "Psychology XII", author: "CDC", classGrade: "TWELVE", stream: "HUMANITIES", subject: "PSYCHOLOGY", bookType: "TEXTBOOK", condition: "GOOD", originalPrice: 550, stock: 4 },
  { title: "History XII Question Bank", author: "HSEB", classGrade: "TWELVE", stream: "HUMANITIES", subject: "HISTORY", bookType: "QUESTION_BANK", condition: "USED", originalPrice: 450, stock: 3 },
  { title: "Geography XI", author: "CDC", classGrade: "ELEVEN", stream: "HUMANITIES", subject: "GEOGRAPHY", bookType: "TEXTBOOK", condition: "HEAVILY_USED", originalPrice: 480, stock: 1 },
  { title: "Population Studies Notes", author: "Build Up", classGrade: "TWELVE", stream: "HUMANITIES", subject: "POPULATION_STUDIES", bookType: "NOTES", condition: "LIKE_NEW", originalPrice: 300, stock: 7 },
  { title: "Political Science XII", author: "CDC", classGrade: "TWELVE", stream: "HUMANITIES", subject: "POLITICAL_SCIENCE", bookType: "TEXTBOOK", condition: "GOOD", originalPrice: 520, stock: 3 },
]

async function main() {
  await prisma.review.deleteMany()
  await prisma.orderItem.deleteMany()
  await prisma.order.deleteMany()
  await prisma.book.deleteMany()

  const created = []
  for (const b of books) {
    const book = await prisma.book.create({
      data: {
        title: b.title,
        author: b.author,
        classGrade: b.classGrade,
        stream: b.stream,
        subject: b.subject as any,
        bookType: b.bookType as any,
        condition: b.condition as any,
        originalPrice: b.originalPrice,
        price: selling(b.originalPrice),
        stock: b.stock,
        frontCoverImage: cover(b.subject, b.stream),
        description: `${b.title} by ${b.author}. Second-hand copy for Grade ${b.classGrade === "ELEVEN" ? "11" : "12"} ${b.stream.toLowerCase()} students.`,
      },
    })
    created.push(book)
  }

  const physics = created.find((b) => b.title === "Principles of Physics XI")!
  const chemistry = created.find((b) => b.title === "Chemistry XI")!
  const math = created.find((b) => b.title === "Mathematics XI")!
  const subtotal = physics.price + chemistry.price + math.price
  const deliveryFee = computeDeliveryFee("KATHMANDU_VALLEY", subtotal)
  const createdAt = new Date(Date.now() - 1000 * 60 * 60 * 24 * 10)

  const order = await prisma.order.create({
    data: {
      customerName: "Aarati Sharma",
      phone: "9801234567",
      address: "Chabahil, near Ganesh temple",
      cityArea: "Kathmandu",
      deliveryOption: "KATHMANDU_VALLEY",
      paymentOption: "COD",
      paymentStatus: "PAID",
      status: "DELIVERED",
      subtotal,
      deliveryFee,
      total: subtotal + deliveryFee,
      estimatedDelivery: computeEstimatedDelivery(createdAt),
      createdAt,
      items: {
        create: [
          { bookId: physics.id, title: physics.title, price: physics.price, quantity: 1 },
          { bookId: chemistry.id, title: chemistry.title, price: chemistry.price, quantity: 1 },
          { bookId: math.id, title: math.title, price: math.price, quantity: 1 },
        ],
      },
    },
  })

  const reviewsData = [
    { book: physics, rating: 4.5, text: "Great condition, barely any marks." },
    { book: chemistry, rating: 4.0, text: "Helpful, some highlighting." },
    { book: math, rating: 5.0, text: null },
  ]

  for (const r of reviewsData) {
    await prisma.review.create({
      data: {
        bookId: r.book.id,
        orderId: order.id,
        customerName: "Aarati Sharma",
        rating: r.rating,
        text: r.text,
      },
    })
    await prisma.book.update({
      where: { id: r.book.id },
      data: {
        ratingSum: { increment: r.rating },
        ratingCount: { increment: 1 },
      },
    })
  }

  const accountancy = created.find((b) => b.title === "Accountancy XI")!
  const createdAt2 = new Date(Date.now() - 1000 * 60 * 60 * 24 * 20)
  await prisma.order.create({
    data: {
      customerName: "Bishal Thapa",
      phone: "9801112222",
      address: "Pulchowk",
      cityArea: "Lalitpur",
      deliveryOption: "KATHMANDU_VALLEY",
      paymentOption: "COD",
      paymentStatus: "PAID",
      status: "DELIVERED",
      subtotal: accountancy.price,
      deliveryFee: computeDeliveryFee("KATHMANDU_VALLEY", accountancy.price),
      total: accountancy.price + computeDeliveryFee("KATHMANDU_VALLEY", accountancy.price),
      estimatedDelivery: computeEstimatedDelivery(createdAt2),
      createdAt: createdAt2,
      items: {
        create: [
          { bookId: accountancy.id, title: accountancy.title, price: accountancy.price, quantity: 1 },
        ],
      },
    },
  })

  console.log(`Seeded ${created.length} books, 2 delivered orders with reviews`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
```

### 8. package.json prisma seed config

```json
{
  "prisma": {
    "seed": "tsx prisma/seed.ts"
  }
}
```

With the script from P1, `pnpm db:seed` runs `prisma db seed`, which invokes `tsx prisma/seed.ts`.

### 9. Generated SVG covers

Seed books reference `/uploads/covers/<stream>-<subject>.svg`. A small generator (added when seeding is first run, or a `scripts/gen-covers.ts`) writes one SVG per subject/stream into `public/uploads/covers/`. Each cover: subject-colored spine, book title placeholder, and the BooksBuy mark. These are placeholders — real uploaded covers replace them per book in P10.

## Deliverable

- `dev.db` created and migrated
- 20+ seeded books across Class 11/12 × all three streams, every `bookType` and `condition`, some with `stock = 0`
- 2 delivered orders, one with 3 reviews (rating cache updated)
- `lib/prisma.ts` singleton, `lib/queries/book.ts` helpers, `lib/constants/taxonomy.ts` + `delivery.ts`

## Verification

```bash
pnpm prisma migrate dev --name init
pnpm db:seed
pnpm prisma studio      # see populated Book / Order / Review tables
pnpm lint && pnpm typecheck && pnpm build
```

In Prisma Studio confirm: `ratingSum`/`ratingCount` are populated on reviewed books; `estimatedDelivery` is set on delivered orders; at least one book has `stock = 0`.

## Out of scope

- API routes, UI pages, cart — those start in P3 (`03-shop-books.md`) and P4 (`04-cart.md`).
- Payment gateway logic — P7 (`07-payments.md`).
