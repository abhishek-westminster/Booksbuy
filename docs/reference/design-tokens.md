# Design Tokens Reference

> The complete visual language for BooksBuy: color tokens, custom shadows, badge color maps, typography, spacing, radii, motion presets, and reusable class patterns. Everything here is authored in `app/globals.css` (Tailwind v4 `@theme`) plus utility classes and motion variants. Components consume these tokens; they never hard-code colors or shadows.

The look is calm and trustworthy: near-white background, pure-white cards, soft gray borders, an emerald primary accent, and subtle layered shadows. Premium but restrained — no gradients, no neon, no 3D flips.

---

## 1. Color tokens

Defined as CSS custom properties and mapped onto shadcn's `--background` / `--card` / `--border` / `--primary` tokens so all shadcn primitives inherit the look.

| Token | CSS var | HSL | Hex | Usage |
|---|---|---|---|---|
| background | `--background` | `0 0% 99%` | `#FAFAFA` | App background (near-white). |
| card | `--card` | `0 0% 100%` | `#FFFFFF` | Cards, sheets, dialogs, inputs. |
| foreground | `--foreground` | `222 47% 11%` | `#0F172A` (neutral-900) | Primary text. |
| muted | `--muted` | `215 16% 47%` | `#64748B` (neutral-500) | Secondary/helper text. |
| border | `--border` | `240 6% 90%` | `#E5E7EB` (neutral-200) | Card borders, dividers, input rings. |
| primary | `--primary` | `152 63% 33%` | `#059669` (emerald-600) | Primary actions, CTAs, active states. |
| primary-foreground | `--primary-foreground` | `0 0% 100%` | `#FFFFFF` | Text on primary. |
| radius | `--radius` | — | `0.75rem` | Base radius scale. |

### `app/globals.css`

```css
@import "tailwindcss";

@theme {
  --color-background: #fafafa;
  --color-card: #ffffff;
  --color-foreground: #0f172a;
  --color-muted: #64748b;
  --color-border: #e5e7eb;
  --color-primary: #059669;
  --color-primary-foreground: #ffffff;

  --shadow-book: 0 1px 2px rgba(0, 0, 0, 0.04), 0 8px 24px -12px rgba(0, 0, 0, 0.18);
  --shadow-card: 0 1px 2px rgba(0, 0, 0, 0.04), 0 4px 12px -6px rgba(0, 0, 0, 0.08);
  --shadow-lift: 0 2px 4px rgba(0, 0, 0, 0.06), 0 16px 32px -16px rgba(0, 0, 0, 0.22);

  --radius: 0.75rem;
  --radius-card: 0.75rem;
  --radius-button: 0.5rem;
  --radius-badge: 0.375rem;
}

:root {
  --background: 0 0% 99%;
  --card: 0 0% 100%;
  --foreground: 222 47% 11%;
  --muted: 215 16% 47%;
  --border: 240 6% 90%;
  --primary: 152 63% 33%;
  --primary-foreground: 0 0% 100%;
  --radius: 0.75rem;
}

@layer utilities {
  .shadow-book { box-shadow: var(--shadow-book); }
  .shadow-card { box-shadow: var(--shadow-card); }
  .shadow-lift { box-shadow: var(--shadow-lift); }
  .rounded-card { border-radius: var(--radius-card); }
  .rounded-button { border-radius: var(--radius-button); }
  .rounded-badge { border-radius: var(--radius-badge); }
}
```

---

## 2. Custom shadow tokens

Three layered shadows. The first layer is a tight 1–2 px contact shadow; the second is a soft, long, offset-blur ambient. `shadow-book` is the widest/liftiest for covers; `shadow-card` is the lightest; `shadow-lift` is the hover elevation.

| Token | CSS value | Usage |
|---|---|---|
| `shadow-book` | `0 1px 2px rgba(0,0,0,.04), 0 8px 24px -12px rgba(0,0,0,.18)` | Book covers (cards + detail + quick view). |
| `shadow-card` | `0 1px 2px rgba(0,0,0,.04), 0 4px 12px -6px rgba(0,0,0,.08)` | Default cards, sheets, summary panels. |
| `shadow-lift` | `0 2px 4px rgba(0,0,0,.06), 0 16px 32px -16px rgba(0,0,0,.22)` | Hover state for book cards and clickable tiles. |

Use the utility classes (`.shadow-book`, `.shadow-card`, `.shadow-lift`) or the raw `var(--shadow-*)` in component styles. A book card rests on `shadow-book` and transitions to `shadow-lift` on hover.

---

## 3. Badge color maps

Badges use a consistent three-part Tailwind set: `bg-{color}-50 text-{color}-700 border-{color}-200`, rendered with `rounded-md border px-2 py-0.5 text-xs font-medium`. The base class pattern is `.badge-base` (see §9).

### Condition badges

| Condition | Tailwind classes |
|---|---|
| Like New | `bg-emerald-50 text-emerald-700 border-emerald-200` |
| Good | `bg-sky-50 text-sky-700 border-sky-200` |
| Used | `bg-amber-50 text-amber-700 border-amber-200` |
| Heavily Used | `bg-rose-50 text-rose-700 border-rose-200` |

### Stream badges

| Stream | Tailwind classes |
|---|---|
| Science | `bg-sky-50 text-sky-700 border-sky-200` |
| Management | `bg-violet-50 text-violet-700 border-violet-200` |
| Humanities | `bg-amber-50 text-amber-700 border-amber-200` |

### Order status badges

| Status | Tailwind classes |
|---|---|
| Pending | `bg-amber-50 text-amber-700 border-amber-200` |
| Confirmed | `bg-blue-50 text-blue-700 border-blue-200` |
| Out for Delivery | `bg-indigo-50 text-indigo-700 border-indigo-200` |
| Delivered | `bg-emerald-50 text-emerald-700 border-emerald-200` |
| Cancelled | `bg-rose-50 text-rose-700 border-rose-200` |

### Payment status badges

| Payment status | Tailwind classes |
|---|---|
| UNPAID | `bg-amber-50 text-amber-700 border-amber-200` |
| PAID | `bg-emerald-50 text-emerald-700 border-emerald-200` |

### Book type chips (neutral)

Book types have no color semantics; they render as neutral chips.

| Book type | Tailwind classes |
|---|---|
| All types | `bg-neutral-100 text-neutral-700 border-neutral-200` |

---

## 4. Typography scale

### Font families

| Family | Token | Usage |
|---|---|---|
| Inter | `--font-sans` (`font-sans`) | Body, UI, inputs, default text. Loaded via `next/font`. |
| Plus Jakarta Sans | `--font-display` (`font-display`) | Headings, hero, display numerals. Inter tight is an acceptable substitute. |

### Sizes

| Element | Classes |
|---|---|
| h1 / hero | `text-4xl md:text-5xl font-display tracking-tight` |
| h2 / section | `text-3xl font-display tracking-tight` |
| h3 / card title | `text-2xl font-display tracking-tight` |
| h4 | `text-xl font-semibold` |
| body | `text-base font-sans text-neutral-700` |
| small | `text-sm text-neutral-700` |
| muted / helper | `text-sm text-neutral-500` |
| price (selling) | `text-lg font-semibold text-neutral-900` |
| price (original) | `text-sm text-neutral-400 line-through` |

### Weights

`font-normal` (body), `font-medium` (labels, badges), `font-semibold` (titles, prices, buttons), `font-bold` (rare — hero emphasis only).

### Tracking

`tracking-tight` on all display headings for a tighter, more premium feel. Body uses default tracking.

---

## 5. Spacing scale

| Context | Classes |
|---|---|
| Section padding | `py-16 md:py-24` |
| Section heading block | `mb-8 md:mb-12` |
| Card padding | `p-5` |
| Grid gaps | `gap-4 sm:gap-6` |
| Container | `mx-auto max-w-6xl px-4 md:px-6` |
| Form field stack | `space-y-4` |
| Badge padding | `px-2 py-0.5` |

`max-w-6xl` (72rem / 1152px) is the content width cap. Hero sections may widen to `max-w-7xl`.

---

## 6. Border radius

| Element | Class | Radius |
|---|---|---|
| Cards, sheets, dialogs | `rounded-xl` (`rounded-card`) | `0.75rem` |
| Buttons, inputs | `rounded-lg` (`rounded-button`) | `0.5rem` |
| Badges, chips | `rounded-md` (`rounded-badge`) | `0.375rem` |
| Avatars, icon bubbles | `rounded-full` | `9999px` |

---

## 7. Motion presets

All motion uses `motion` (motion.dev). Variants live in `lib/motion.ts` and are imported by components. Every preset respects `useReducedMotion()` — when reduced motion is preferred, transforms/opacities collapse to instant fades or no animation (see §7.7).

### 7.1 Fade-in (default entrance)

```ts
export const fadeIn = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] },
}
```

Used by: section headings, page content, empty/error states.

### 7.2 Stagger (grid + panel entrance)

```ts
export const stagger = {
  animate: { transition: { staggerChildren: 0.05 } },
}

export const staggerItem = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] },
}
```

Parent uses `stagger`; each child (book card, panel) uses `staggerItem`.

### 7.3 Hover lift (book card)

```ts
export const hoverLift = {
  whileHover: { y: -4 },
  transition: { duration: 0.3, ease: [0.22, 1, 0.36, 1] },
}
```

Pairs with `shadow-book → shadow-lift` via a CSS transition on `box-shadow`.

### 7.4 Cover swipe (front/back)

No 3D flip — a 2D crossfade with a horizontal swipe. Tapping the cover swaps front ↔ back.

```ts
export const coverSwipe = {
  initial: { opacity: 0, x: 40 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -40 },
  transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] },
}
```

Wrap in `<AnimatePresence mode="wait">` keyed by `side`. Reverse direction (`x: -40` enter, `x: 40` exit) when swiping back→front.

### 7.5 Drawer slide (cart / mobile menu)

```ts
export const drawerSlide = {
  initial: { x: "100%" },
  animate: { x: 0 },
  exit: { x: "100%" },
  transition: { type: "tween", duration: 0.3, ease: [0.22, 1, 0.36, 1] },
}
```

Right-side cart drawer. Left-side mobile menu mirrors `x: "-100%"` enter/exit.

### 7.6 Success pop (order placed checkmark)

```ts
export const successPop = {
  initial: { scale: 0 },
  animate: { scale: 1 },
  transition: { type: "spring", stiffness: 260, damping: 18, duration: 0.5 },
}
```

Used on the order success hero checkmark and the "added to cart" confirmation.

### 7.7 `prefers-reduced-motion` handling

```ts
import { useReducedMotion } from "motion/react"

export function useMotionProps(preset) {
  const reduce = useReducedMotion()
  if (!reduce) return preset
  return {
    ...preset,
    initial: { opacity: preset.initial?.opacity ?? 0 },
    animate: { opacity: preset.animate?.opacity ?? 1 },
    exit: { opacity: preset.exit?.opacity ?? 0 },
    transition: { duration: 0.15 },
  }
}
```

When reduced motion is preferred: all `x`/`y`/`scale` transforms are dropped, leaving only a quick opacity fade (150ms). Drawer slides become fades. The success pop becomes a fade-in. No infinite/looping animations are used anywhere in the app.

---

## 8. Motion variant tokens summary

| Preset | Properties | Duration | Ease |
|---|---|---|---|
| `fadeIn` | opacity 0→1, y 20→0 | 0.5s | `[0.22,1,0.36,1]` |
| `stagger` | staggerChildren 0.05 | — | — |
| `staggerItem` | opacity 0→1, y 16→0 | 0.4s | `[0.22,1,0.36,1]` |
| `hoverLift` | y 0→-4 | 0.3s | `[0.22,1,0.36,1]` |
| `coverSwipe` | opacity + x ±40 | 0.4s | `[0.22,1,0.36,1]` |
| `drawerSlide` | x ±100% | 0.3s tween | `[0.22,1,0.36,1]` |
| `successPop` | scale 0→1 | 0.5s spring (260/18) | spring |

The shared ease `[0.22, 1, 0.36, 1]` is an "easeOutExpo"-style curve that gives a confident, slightly fast settle.

---

## 9. Reusable class patterns

Composable utility class sets used across components. Defined as plain Tailwind class strings (optionally extracted into `@apply` helpers in `globals.css`).

| Pattern | Classes | Usage |
|---|---|---|
| `.card` | `bg-card border border-border rounded-xl shadow-card p-5` | Default card surface. |
| `.hover-lift` | `transition-shadow duration-300 hover:shadow-lift hover:-translate-y-1` | Hover elevation for book cards / tiles. |
| `.badge-base` | `inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium` | Base for all colored badges (condition/stream/status). |
| `.section` | `py-16 md:py-24` | Section vertical rhythm. |
| `.container` | `mx-auto max-w-6xl px-4 md:px-6` | Page content container. |
| `.price-display` | `text-lg font-semibold text-neutral-900` | Selling price. |
| `.price-original` | `text-sm text-neutral-400 line-through` | Struck-through original price. |
| `.muted-text` | `text-sm text-neutral-500` | Helper / secondary text. |
| `.btn-primary` | `bg-primary text-primary-foreground rounded-lg font-medium hover:bg-emerald-700 transition-colors` | Primary CTA. |
| `.input-base` | `bg-card border border-border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary/30 focus:border-primary` | Form inputs. |

### Example badge component using `.badge-base`

```tsx
import { CONDITIONS } from "@/lib/constants/taxonomy"
import type { BookCondition } from "@prisma/client"
import { cn } from "@/lib/utils"

export function ConditionBadge({ condition }: { condition: BookCondition }) {
  const entry = CONDITIONS.find((c) => c.value === condition)!
  return (
    <span className={cn("badge-base", entry.badge)}>
      {entry.label}
    </span>
  )
}
```

---

## 10. Iconography

- **Primary:** `hugeicons-react` — tree-shakeable, used for shop/marketing icons (delivery truck, shield-check, cash, wallet, star, search).
- **shadcn-internal:** `lucide-react` (shadcn peer dep) — used only inside shadcn primitives.
- **Brand marks:** `react-icons` for eSewa/Khalti brand marks at checkout if needed.

Icons render in `text-neutral-500` by default, `text-primary` on primary surfaces, sized `size-4` / `size-5` (`h-4 w-4` / `h-5 w-5`).

---

## 11. Cross-references

- **Badge value → color mappings (source enums)** → [`taxonomy.md`](./taxonomy.md)
- **Cover visuals (subject color map, layout)** → [`cover-generation.md`](./cover-generation.md)
- **Seed catalog (book cards these tokens render)** → [`seed-catalog.md`](./seed-catalog.md)
