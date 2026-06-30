import { SUBJECT_COLORS, SUBJECT_LABELS, CLASS_LABELS } from "@/lib/constants/taxonomy"

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(" ")
  const lines: string[] = []
  let current = ""
  for (const word of words) {
    if ((current + " " + word).trim().length > maxChars) {
      if (current) lines.push(current.trim())
      current = word
    } else {
      current = current ? current + " " + word : word
    }
  }
  if (current) lines.push(current.trim())
  return lines.slice(0, 4)
}

export function generateCoverSVG(book: {
  title: string
  subject: string
  classGrade: string
  condition?: string
}, side: "front" | "back"): string {
  const color = SUBJECT_COLORS[book.subject] || "#475569"
  const darkerColor = color
  const width = 400
  const height = 600

  if (side === "front") {
    const titleLines = wrapText(book.title, 22)
    const titleStartY = 240
    const titleLineHeight = 36
    const subjectLabel = SUBJECT_LABELS[book.subject] || book.subject
    const classLabel = CLASS_LABELS[book.classGrade] || `Class ${book.classGrade}`

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" fill="${color}" />
  <rect x="0" y="0" width="32" height="${height}" fill="${darkerColor}" opacity="0.5" />
  <rect x="16" y="0" width="2" height="${height}" fill="white" opacity="0.15" />
  <rect x="20" y="20" width="${width - 40}" height="${height - 40}" fill="none" stroke="white" stroke-opacity="0.1" stroke-width="1" rx="4" />
  <text x="50" y="60" font-family="Inter, sans-serif" font-size="14" fill="white" fill-opacity="0.8" font-weight="600" letter-spacing="1.5">${escapeXml(subjectLabel.toUpperCase())}</text>
  ${titleLines.map((line, i) => `<text x="50" y="${titleStartY + i * titleLineHeight}" font-family="Inter, sans-serif" font-size="26" fill="white" font-weight="700">${escapeXml(line)}</text>`).join("\n  ")}
  <text x="50" y="${height - 60}" font-family="Inter, sans-serif" font-size="16" fill="white" fill-opacity="0.8" font-weight="500">${escapeXml(classLabel)}</text>
  <text x="${width - 20}" y="${height - 30}" font-family="Inter, sans-serif" font-size="11" fill="white" fill-opacity="0.4" text-anchor="end">BooksBuy</text>
</svg>`
  }

  const conditionLabel = book.condition ? book.condition.replace(/_/g, " ").toLowerCase() : ""
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" fill="${color}" />
  <rect x="${width - 32}" y="0" width="32" height="${height}" fill="${darkerColor}" opacity="0.5" />
  <rect x="20" y="20" width="${width - 40}" height="${height - 40}" fill="none" stroke="white" stroke-opacity="0.1" stroke-width="1" rx="4" />
  <text x="50" y="80" font-family="Inter, sans-serif" font-size="14" fill="white" fill-opacity="0.8" font-weight="600" letter-spacing="1">ABOUT THIS BOOK</text>
  <text x="50" y="130" font-family="Inter, sans-serif" font-size="16" fill="white" fill-opacity="0.7">${escapeXml(book.title)}</text>
  <text x="50" y="180" font-family="Inter, sans-serif" font-size="14" fill="white" fill-opacity="0.6">A quality second-hand book available for</text>
  <text x="50" y="202" font-family="Inter, sans-serif" font-size="14" fill="white" fill-opacity="0.6">purchase on BooksBuy at 40% off the</text>
  <text x="50" y="224" font-family="Inter, sans-serif" font-size="14" fill="white" fill-opacity="0.6">original price. Buy affordable books today.</text>
  ${conditionLabel ? `<text x="50" y="${height - 120}" font-family="Inter, sans-serif" font-size="14" fill="white" fill-opacity="0.7" font-weight="500">Condition: ${escapeXml(conditionLabel)}</text>` : ""}
  <text x="${width - 20}" y="${height - 30}" font-family="Inter, sans-serif" font-size="11" fill="white" fill-opacity="0.4" text-anchor="end">BooksBuy</text>
</svg>`
}

export function saveCoverSVG(
  book: { title: string; subject: string; classGrade: string; condition?: string },
  side: "front" | "back",
  filename: string
): { svg: string; path: string } {
  const svg = generateCoverSVG(book, side)
  const path = `/uploads/generated/${filename}-${side}.svg`
  return { svg, path }
}
