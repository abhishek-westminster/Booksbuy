# BooksBuy Cover Generation

Generated SVG cover system for seed books without source artwork. Each seed book receives a deterministic, calm, single-color cover based on its subject.

---

## Subject → Color Map

Each subject maps to a distinct calm Tailwind color used as the cover background and spine tint.

| Subject | Color token | Hex |
| --- | --- | --- |
| Physics | blue-600 | #2563eb |
| Chemistry | emerald-600 | #059669 |
| Biology | green-600 | #16a34a |
| Mathematics | indigo-600 | #4f46e5 |
| English | rose-500 | #f43f5e |
| Nepali | amber-600 | #d97706 |
| Social Studies/Life Skill | teal-600 | #0d9488 |
| Computer Science | violet-600 | #7c3aed |
| Accountancy | cyan-700 | #0e7490 |
| Economics | orange-600 | #ea580c |
| Business Studies | slate-700 | #334155 |
| Business Mathematics | indigo-700 | #4338ca |
| Marketing | fuchsia-600 | #c026d3 |
| Hotel Management | orange-700 | #c2410c |
| Sociology | stone-600 | #57534e |
| Psychology | purple-600 | #9333ea |
| Political Science | red-700 | #b91c1c |
| History | amber-700 | #b45309 |
| Geography | lime-700 | #4d7c0f |
| Population Studies | stone-700 | #44403c |

Spine and border tints are derived by darkening the background hex by ~25%.

---

## Cover Layout (Front)

Aspect ratio **2:3** (e.g. 400×600). All text is white.

| Region | Position | Style |
| --- | --- | --- |
| Background | full | solid subject color |
| Spine | left 8% width | darker shade of subject color |
| Subject label | top, ~5% inset | white/80, `text-xs`, uppercase, letter-spaced |
| Title | centered vertically | white, `font-semibold`, 2–3 lines max, wrapped ~20 chars/line |
| Class label | bottom, ~6% inset | white/80, "Class 11" / "Class 12" |
| BooksBuy mark | bottom-right corner | white/40, small, "BooksBuy" |
| Inner border | inset ~4% | white/10, 1px stroke |

## Cover Layout (Back)

Same background and spine as front.

| Region | Position | Style |
| --- | --- | --- |
| Background | full | solid subject color |
| Spine | left 8% width | darker shade |
| "About this book" placeholder | top, ~8% inset | white/70, `text-sm`, 3–4 wrapped lines |
| Condition label | mid-bottom | white/60, small, "Condition: <condition>" |
| BooksBuy mark | bottom-right corner | white/40, "BooksBuy" |
| Inner border | inset ~4% | white/10, 1px stroke |

---

## SVG Generation — `lib/cover-gen.ts`

Generates an SVG string for a book cover. Text wraps at ~20 characters per line and is vertically centered.

```ts
import { createId } from "@paralleldrive/cuid2";

const SUBJECT_COLOR: Record<string, string> = {
  Physics: "#2563eb",
  Chemistry: "#059669",
  Biology: "#16a34a",
  Mathematics: "#4f46e5",
  English: "#f43f5e",
  Nepali: "#d97706",
  "Social Studies/Life Skill": "#0d9488",
  "Computer Science": "#7c3aed",
  Accountancy: "#0e7490",
  Economics: "#ea580c",
  "Business Studies": "#334155",
  "Business Mathematics": "#4338ca",
  Marketing: "#c026d3",
  "Hotel Management": "#c2410c",
  Sociology: "#57534e",
  Psychology: "#9333ea",
  "Political Science": "#b91c1c",
  History: "#b45309",
  Geography: "#4d7c0f",
  "Population Studies": "#44403c",
};

export type CoverBook = {
  title: string;
  subject: string;
  classLevel: 11 | 12;
  condition?: string;
};

const WIDTH = 400;
const HEIGHT = 600;
const MAX_CHARS_PER_LINE = 20;
const MAX_LINES = 3;
const SPINE_WIDTH = Math.round(WIDTH * 0.08);
const INSET = 16;

function darken(hex: string, factor = 0.75) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * factor);
  const g = Math.round(((n >> 8) & 255) * factor);
  const b = Math.round((n & 255) * factor);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

function wrapTitle(title: string) {
  const words = title.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    if ((current + " " + word).trim().length <= MAX_CHARS_PER_LINE) {
      current = (current + " " + word).trim();
    } else {
      if (current) lines.push(current);
      current = word;
    }
    if (lines.length >= MAX_LINES) break;
  }
  if (current && lines.length < MAX_LINES) lines.push(current);
  return lines.slice(0, MAX_LINES);
}

function escapeXml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function textBlock(
  lines: string[],
  centerX: number,
  centerY: number,
  fontSize: number,
  fill: string,
  weight: string = "600"
) {
  const lineHeight = Math.round(fontSize * 1.35);
  const total = lines.length * lineHeight;
  const startY = centerY - total / 2 + lineHeight / 2;
  return lines
    .map(
      (line, i) =>
        `<text x="${centerX}" y="${startY + i * lineHeight}" font-size="${fontSize}" font-family="Inter, system-ui, sans-serif" font-weight="${weight}" fill="${fill}" text-anchor="middle" dominant-baseline="middle">${escapeXml(line)}</text>`
    )
    .join("");
}

export function generateCoverSVG(book: CoverBook, side: "front" | "back") {
  const bg = SUBJECT_COLOR[book.subject] ?? "#334155";
  const spine = darken(bg, 0.75);
  const titleLines = wrapTitle(book.title);
  const subjectUpper = escapeXml(book.subject.toUpperCase());

  const marks = `
    <rect x="${INSET}" y="${INSET}" width="${WIDTH - INSET * 2}" height="${HEIGHT - INSET * 2}" fill="none" stroke="rgba(255,255,255,0.10)" stroke-width="1" rx="6" />
    <text x="${WIDTH - INSET - 4}" y="${HEIGHT - INSET - 6}" font-size="11" font-family="Inter, system-ui, sans-serif" font-weight="500" fill="rgba(255,255,255,0.40)" text-anchor="end" dominant-baseline="middle">BooksBuy</text>
  `;

  let body = "";
  if (side === "front") {
    body = `
      ${textBlock([subjectUpper], WIDTH / 2, 56, 13, "rgba(255,255,255,0.80)", "500")}
      ${textBlock(titleLines, WIDTH / 2, HEIGHT / 2, 26, "#ffffff", "600")}
      ${textBlock([book.classLevel === 11 ? "Class 11" : "Class 12"], WIDTH / 2, HEIGHT - 56, 14, "rgba(255,255,255,0.80)", "500")}
    `;
  } else {
    const aboutLines = [
      "This second-hand copy is curated",
      "for NEB Class " + book.classLevel + " students,",
      "verified for completeness and",
      "offered at 40% off the new price.",
    ];
    body = `
      ${textBlock(["ABOUT THIS BOOK"], WIDTH / 2, 100, 14, "rgba(255,255,255,0.80)", "600")}
      ${textBlock(aboutLines, WIDTH / 2, 180, 15, "rgba(255,255,255,0.70)", "400")}
      ${book.condition ? textBlock(["Condition: " + book.condition], WIDTH / 2, HEIGHT - 120, 13, "rgba(255,255,255,0.60)", "500") : ""}
    `;
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
  <rect width="${WIDTH}" height="${HEIGHT}" fill="${bg}" />
  <rect x="0" y="0" width="${SPINE_WIDTH}" height="${HEIGHT}" fill="${spine}" />
  ${body}
  ${marks}
</svg>`;
}

export function generateCoverPaths(subject: string, title: string) {
  return {
    front: `/uploads/generated/${createId()}.svg`,
    back: `/uploads/generated/${createId()}.svg`,
  };
}
```

### Saving covers during seed

```ts
import { generateCoverSVG } from "../lib/cover-gen";
import { createId } from "@paralleldrive/cuid2";
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

export function seedBookCovers(book: CoverBook) {
  const dir = join(process.cwd(), "public", "uploads", "generated");
  mkdirSync(dir, { recursive: true });
  const frontId = createId();
  const backId = createId();
  writeFileSync(join(dir, `${frontId}.svg`), generateCoverSVG(book, "front"));
  writeFileSync(join(dir, `${backId}.svg`), generateCoverSVG(book, "back"));
  return {
    frontCoverImage: `/uploads/generated/${frontId}.svg`,
    backCoverImage: `/uploads/generated/${backId}.svg`,
  };
}
```

The returned paths are stored on `Book.frontCoverImage` and `Book.backCoverImage`.

---

## Size Variants

The same SVG is served at one path and rendered at multiple sizes via CSS width. Because SVGs are vector, scaling is lossless.

| Variant | Use | Width class | Approx rendered width |
| --- | --- | --- | ---: |
| `sm` | Product card grid | `w-32` (128px) | 128 |
| `md` | Quick view modal | `w-48` (192px) | 192 |
| `lg` | Product detail page | `w-64` (256px) | 256 |

### React usage

```tsx
type Size = "sm" | "md" | "lg";

const SIZE_CLASS: Record<Size, string> = {
  sm: "w-32",
  md: "w-48",
  lg: "w-64",
};

export function CoverImage({ src, alt, size = "sm" }: { src: string; alt: string; size?: Size }) {
  return (
    <img
      src={src}
      alt={alt}
      className={`${SIZE_CLASS[size]} aspect-[2/3] object-cover rounded-lg`}
    />
  );
}
```

The `aspect-[2/3]` Tailwind class matches the SVG's intrinsic `2:3` aspect ratio so no cropping occurs across size variants.

---

## Seeding Summary

1. **For each seed book** in `prisma/seed.ts`:
   - Validate subject against `STREAM_SUBJECTS[stream]`.
   - Compute `price = round(originalPrice * 0.6)`.
   - Call `seedBookCovers(book)` to write `front.svg` + `back.svg` under `public/uploads/generated/`.
   - Create the `Book` record with `frontCoverImage` + `backCoverImage` paths, `ratingSum: 0`, `ratingCount: 0`.
2. **Verified outputs** appear at e.g. `public/uploads/generated/clrk3x9a00000.svg`.
3. **Per class×stream combo** (6 total): 6–10 books → 12–20 SVG files each.
4. **Reviews** attached only to `DELIVERED` orders; half-star ratings update the `Book` cache columns.