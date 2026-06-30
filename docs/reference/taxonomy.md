# Taxonomy Reference

> Single source of truth for every enum, label, badge color, and constant map in BooksBuy. These values back the Prisma schema (`prisma/schema.prisma`), the guided drill-down flow, the filter chips, the badge components, and the checkout/order surfaces. If a value appears in the UI, it is defined here first.

All enum *values* are uppercase snake_case strings persisted by Prisma. All *labels* are the human-readable strings rendered in the UI. Badge color tokens map to Tailwind utility sets defined in [`design-tokens.md`](./design-tokens.md).

---

## 1. Class — `ClassGrade`

Two grades, mirroring the NEB +2 structure (Class 11 and Class 12).

| Value | Label | Notes |
|---|---|---|
| `ELEVEN` | Class 11 | First year of +2. |
| `TWELVE` | Class 12 | Second year of +2. |

Used by: `Book.classGrade`, guided flow step 1 (`?classLevel=11`), home `ClassCards`, admin book filters.

---

## 2. Stream — `Stream`

Three streams aligned with the NEB +2 curriculum.

| Value | Label | Badge color | Tailwind set |
|---|---|---|---|
| `SCIENCE` | Science | sky | `bg-sky-50 text-sky-700 border-sky-200` |
| `MANAGEMENT` | Management | violet | `bg-violet-50 text-violet-700 border-violet-200` |
| `HUMANITIES` | Humanities | amber | `bg-amber-50 text-amber-700 border-amber-200` |

Used by: `Book.stream`, guided flow step 2 (`?stream=SCIENCE`), book card stream badge, admin filters. Note: Science and Management both include Computer Science as a subject; Humanities treats it as optional.

---

## 3. Subject — `Subject`

20 enum values. `SUBJECT_LABELS` provides display strings; `STREAM_SUBJECTS` defines which subjects appear under each stream.

| Value | Label |
|---|---|
| `ENGLISH` | English |
| `NEPALI` | Nepali |
| `SOCIAL_STUDIES` | Social Studies / Life Skill |
| `PHYSICS` | Physics |
| `CHEMISTRY` | Chemistry |
| `MATHEMATICS` | Mathematics |
| `BIOLOGY` | Biology |
| `COMPUTER_SCIENCE` | Computer Science |
| `ACCOUNTANCY` | Accountancy |
| `ECONOMICS` | Economics |
| `BUSINESS_STUDIES` | Business Studies |
| `BUSINESS_MATHEMATICS` | Business Mathematics |
| `MARKETING` | Marketing |
| `HOTEL_MANAGEMENT` | Hotel Management |
| `SOCIOLOGY` | Sociology |
| `PSYCHOLOGY` | Psychology |
| `POLITICAL_SCIENCE` | Political Science |
| `HISTORY` | History |
| `GEOGRAPHY` | Geography |
| `POPULATION_STUDIES` | Population Studies |

### STREAM_SUBJECTS map

The guided flow renders the subject panel from `STREAM_SUBJECTS[stream]`. Order matters — common subjects come first, then stream-specific subjects in curriculum order.

| Stream | Subjects (in panel order) |
|---|---|
| Science | English, Nepali, Social Studies / Life Skill, Physics, Chemistry, Mathematics, Biology, Computer Science |
| Management | English, Nepali, Social Studies / Life Skill, Accountancy, Economics, Business Studies, Business Mathematics, Marketing, Computer Science, Hotel Management |
| Humanities | English, Nepali, Social Studies / Life Skill, Economics, Sociology, Psychology, Political Science, History, Geography, Population Studies, Computer Science (optional) |

### Common subjects

`COMMON_SUBJECTS` = `["ENGLISH", "NEPALI", "SOCIAL_STUDIES"]` — appear at the top of every stream's subject panel. Computer Science appears in all three streams but is *optional* under Humanities, so it is not in `COMMON_SUBJECTS`.

---

## 4. Book Type — `BookType`

7 values describing the kind of used book.

| Value | Label |
|---|---|
| `TEXTBOOK` | Textbook |
| `GUIDE` | Guide |
| `SOLUTION` | Solution |
| `OLD_IS_GOLD` | Old Is Gold |
| `QUESTION_BANK` | Question Bank |
| `PRACTICAL_BOOK` | Practical Book |
| `NOTES` | Notes |

Used by: `Book.bookType`, filter chips on the books grid, admin book form. No badge color — book types render as neutral chips (`bg-neutral-100 text-neutral-700`).

---

## 5. Condition — `BookCondition`

4 values describing physical wear. Each maps to a badge color.

| Value | Label | Badge color | Tailwind set |
|---|---|---|---|
| `LIKE_NEW` | Like New | emerald | `bg-emerald-50 text-emerald-700 border-emerald-200` |
| `GOOD` | Good | sky | `bg-sky-50 text-sky-700 border-sky-200` |
| `USED` | Used | amber | `bg-amber-50 text-amber-700 border-amber-200` |
| `HEAVILY_USED` | Heavily Used | rose | `bg-rose-50 text-rose-700 border-rose-200` |

Used by: `Book.condition`, book card condition badge, detail page, admin book form.

---

## 6. Order Status — `OrderStatus`

5 values with a linear happy path plus a terminal cancel branch.

| Value | Label | Badge color | Tailwind set |
|---|---|---|---|
| `PENDING` | Pending | amber | `bg-amber-50 text-amber-700 border-amber-200` |
| `CONFIRMED` | Confirmed | blue | `bg-blue-50 text-blue-700 border-blue-200` |
| `OUT_FOR_DELIVERY` | Out for Delivery | indigo | `bg-indigo-50 text-indigo-700 border-indigo-200` |
| `DELIVERED` | Delivered | emerald | `bg-emerald-50 text-emerald-700 border-emerald-200` |
| `CANCELLED` | Cancelled | rose | `bg-rose-50 text-rose-700 border-rose-200` |

### State transitions

```
                     (gateway PAID auto)
  PENDING ─────────────────────────────► CONFIRMED ─────► OUT_FOR_DELIVERY ─────► DELIVERED
     │                                                                              │
     │  (admin)                                                                     │
     └────────────────────► CANCELLED                                      reviews enabled
```

- `PENDING → CONFIRMED`: automatic once `paymentStatus` becomes `PAID` (gateway verified, or COD/Bank Transfer confirmed by admin). Admin can also advance manually.
- `CONFIRMED → OUT_FOR_DELIVERY → DELIVERED`: admin-driven status advances from the dashboard.
- `PENDING → CANCELLED`: admin cancel, or auto-cancel after 30 min for unpaid eSewa/Khalti orders (see [`payment-flows.md`](./payment-flows.md)). Stock is restored on cancel.
- `DELIVERED` is the only state that unlocks the review form.

---

## 7. Payment Status — `PaymentStatus`

| Value | Label | Badge color | Tailwind set |
|---|---|---|---|
| `UNPAID` | Unpaid | amber | `bg-amber-50 text-amber-700 border-amber-200` |
| `PAID` | Paid | emerald | `bg-emerald-50 text-emerald-700 border-emerald-200` |

Orders are created `UNPAID`. The gateway callback/verify step (Khalti lookup, eSewa status check) or admin manual confirmation flips this to `PAID`, which in turn auto-advances `OrderStatus` from `PENDING` to `CONFIRMED`. See [`payment-flows.md`](./payment-flows.md) for the per-method lifecycle.

---

## 8. Payment Option — `PaymentOption`

4 values. Each renders with an icon at checkout and on the order page.

| Value | Label | Icon (hugeicons-react) | Online retry? |
|---|---|---|---|
| `ESEWA` | eSewa | wallet / eSewa mark | Yes — form-POST redirect |
| `KHALTI` | Khalti | wallet / Khalti mark | Yes — server initiate + redirect |
| `BANK_TRANSFER` | Bank Transfer | bank / building icon | No — admin confirms manually |
| `COD` | Cash on Delivery | cash / money icon | No — pay on delivery |

Used by: `Order.paymentOption`, checkout radio group, order page, `/orders/[id]/pay` retry page.

---

## 9. Delivery Option — `DeliveryOption`

| Value | Label | Fee | Notes |
|---|---|---|---|
| `KATHMANDU_VALLEY` | Kathmandu Valley delivery | Rs. 100 (free over Rs. 2000) | Only for addresses inside the valley areas. |
| `PICKUP_LATER` | Pickup later | Free | Fallback for out-of-valley users; no delivery. |

Used by: `Order.deliveryOption`, checkout delivery radio, order page. The fee is computed server-side authoritatively (see delivery fee rules below).

### Valley delivery areas

`VALLEY_AREAS` — the city/area dropdown options for `KATHMANDU_VALLEY` delivery:

1. Kathmandu
2. Lalitpur
3. Bhaktapur
4. Kirtipur
5. Madhyapur Thimi
6. Budhanilkantha

Out-of-valley users must use `PICKUP_LATER` — there is no paid out-of-valley shipping.

### Delivery fee rules

`computeDeliveryFee(option, subtotal)` resolves as follows:

| Scenario | Fee |
|---|---|
| `PICKUP_LATER` | Rs. 0 |
| `KATHMANDU_VALLEY`, subtotal ≥ Rs. 2000 | Rs. 0 (free) |
| `KATHMANDU_VALLEY`, subtotal < Rs. 2000 | Rs. 100 |
| Out of valley (forced to pickup) | Rs. 0 |

Estimated delivery = `createdAt + 2–3 business days`, skipping Saturday (0) and Sunday (6), stored as `Order.estimatedDelivery`.

---

## 10. Pricing

`price = 60% of originalPrice` (40% off), rounded to the nearest rupee. `originalPrice` is the new-book price shown struck-through. Example: `originalPrice = 800` → `price = 480`, displayed as ~~Rs. 800~~ **Rs. 480** with a "40% off" tag.

---

## 11. Reviews

- Allowed only after `OrderStatus === DELIVERED`.
- Half-star precision: `rating` is a `Float` from `0.5` to `5.0` in `0.5` steps.
- Stars required, text optional (max 1000 chars).
- Public immediately on creation; admin can hide (`hidden = true`) via moderation. Hidden reviews are excluded from public lists and from the `ratingSum`/`ratingCount` cache on the book.
- One review per book per order — enforced by `@@unique([orderId, bookId])`.
- `Book.ratingSum` (Float) + `Book.ratingCount` (Int) are a denormalized cache, updated atomically inside the review-create transaction. Average = `ratingSum / ratingCount`.

---

## 12. Constants file — `lib/constants/taxonomy.ts`

```ts
import type { Subject, Stream, ClassGrade, BookType, BookCondition } from "@prisma/client"

export const CLASS_GRADES: { value: ClassGrade; label: string }[] = [
  { value: "ELEVEN", label: "Class 11" },
  { value: "TWELVE", label: "Class 12" },
]

export const STREAMS: { value: Stream; label: string; badge: string }[] = [
  { value: "SCIENCE", label: "Science", badge: "bg-sky-50 text-sky-700 border-sky-200" },
  { value: "MANAGEMENT", label: "Management", badge: "bg-violet-50 text-violet-700 border-violet-200" },
  { value: "HUMANITIES", label: "Humanities", badge: "bg-amber-50 text-amber-700 border-amber-200" },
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

export const CONDITIONS: { value: BookCondition; label: string; badge: string }[] = [
  { value: "LIKE_NEW", label: "Like New", badge: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  { value: "GOOD", label: "Good", badge: "bg-sky-50 text-sky-700 border-sky-200" },
  { value: "USED", label: "Used", badge: "bg-amber-50 text-amber-700 border-amber-200" },
  { value: "HEAVILY_USED", label: "Heavily Used", badge: "bg-rose-50 text-rose-700 border-rose-200" },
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

export const ORDER_STATUSES: { value: OrderStatus; label: string; badge: string }[] = [
  { value: "PENDING", label: "Pending", badge: "bg-amber-50 text-amber-700 border-amber-200" },
  { value: "CONFIRMED", label: "Confirmed", badge: "bg-blue-50 text-blue-700 border-blue-200" },
  { value: "OUT_FOR_DELIVERY", label: "Out for Delivery", badge: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  { value: "DELIVERED", label: "Delivered", badge: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  { value: "CANCELLED", label: "Cancelled", badge: "bg-rose-50 text-rose-700 border-rose-200" },
]

export const PAYMENT_STATUSES: { value: PaymentStatus; label: string; badge: string }[] = [
  { value: "UNPAID", label: "Unpaid", badge: "bg-amber-50 text-amber-700 border-amber-200" },
  { value: "PAID", label: "Paid", badge: "bg-emerald-50 text-emerald-700 border-emerald-200" },
]

export const PAYMENT_OPTIONS: { value: PaymentOption; label: string }[] = [
  { value: "ESEWA", label: "eSewa" },
  { value: "KHALTI", label: "Khalti" },
  { value: "BANK_TRANSFER", label: "Bank Transfer" },
  { value: "COD", label: "Cash on Delivery" },
]

export const DELIVERY_OPTIONS: { value: DeliveryOption; label: string }[] = [
  { value: "KATHMANDU_VALLEY", label: "Kathmandu Valley delivery" },
  { value: "PICKUP_LATER", label: "Pickup later" },
]
```

> `OrderStatus`, `PaymentStatus`, `PaymentOption`, `DeliveryOption` are also generated by Prisma — import them as types alongside the others.

## 13. Constants file — `lib/constants/delivery.ts`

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
  subtotal: number,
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

export function isValleyArea(cityArea: string): boolean {
  return VALLEY_AREAS.includes(cityArea)
}
```

---

## 14. Validation helpers

`lib/validations/order.ts` re-uses these enums for zod parsing. The phone regex `^9[6-8]\d{8}$` matches Nepal mobile prefixes 96/97/98 (e.g. `9801234567`). The review schema clamps `rating` to `0.5`–`5.0` in `0.5` steps.

## 15. Cross-references

- **Payment lifecycle + gateway wiring** → [`payment-flows.md`](./payment-flows.md)
- **Seed catalog (real NEB titles per class×stream)** → [`seed-catalog.md`](./seed-catalog.md)
- **Badge Tailwind class strings + design tokens** → [`design-tokens.md`](./design-tokens.md)
- **Generated SVG cover system** → [`cover-generation.md`](./cover-generation.md)
