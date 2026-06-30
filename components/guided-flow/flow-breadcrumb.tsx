"use client"

import Link from "next/link"
import { ChevronRight } from "lucide-react"
import { CLASS_LABELS, STREAM_LABELS, SUBJECT_LABELS } from "@/lib/constants/taxonomy"

export function FlowBreadcrumb({
  classLevel,
  stream,
  subject,
}: {
  classLevel?: string
  stream?: string
  subject?: string
}) {
  const crumbs: { label: string; href: string }[] = [
    { label: "Books", href: "/books" },
  ]
  if (classLevel) {
    crumbs.push({
      label: CLASS_LABELS[classLevel] ?? classLevel,
      href: `/books?classLevel=${classLevel}`,
    })
  }
  if (classLevel && stream) {
    crumbs.push({
      label: STREAM_LABELS[stream] ?? stream,
      href: `/books?classLevel=${classLevel}&stream=${stream}`,
    })
  }
  if (classLevel && stream && subject) {
    crumbs.push({
      label: SUBJECT_LABELS[subject] ?? subject,
      href: `/books?classLevel=${classLevel}&stream=${stream}&subject=${subject}`,
    })
  }

  return (
    <nav className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
      {crumbs.map((crumb, i) => {
        const last = i === crumbs.length - 1
        return (
          <span key={crumb.href} className="flex items-center gap-1">
            {last ? (
              <span className="font-medium text-foreground">{crumb.label}</span>
            ) : (
              <Link href={crumb.href} className="transition-colors hover:text-foreground">
                {crumb.label}
              </Link>
            )}
            {!last && <ChevronRight className="h-3.5 w-3.5" />}
          </span>
        )
      })}
    </nav>
  )
}
