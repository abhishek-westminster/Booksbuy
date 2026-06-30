"use client"

import { useRouter, useSearchParams } from "next/navigation"
import { cn } from "@/lib/utils"
import { ALL_BOOK_TYPES, BOOK_TYPE_LABELS } from "@/lib/constants/taxonomy"

export function BookTypeFilter({
  classLevel,
  stream,
  subject,
}: {
  classLevel: string
  stream: string
  subject: string
}) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const current = searchParams.get("bookType") ?? ""

  function select(bookType: string) {
    const params = new URLSearchParams()
    params.set("classLevel", classLevel)
    params.set("stream", stream)
    params.set("subject", subject)
    if (bookType) params.set("bookType", bookType)
    router.push(`/books?${params.toString()}`)
  }

  return (
    <div className="flex flex-wrap gap-2">
      <button
        onClick={() => select("")}
        className={cn(
          "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
          current === ""
            ? "border-primary bg-primary text-primary-foreground"
            : "border-border bg-background text-muted-foreground hover:text-foreground"
        )}
      >
        All
      </button>
      {ALL_BOOK_TYPES.map((type) => (
        <button
          key={type}
          onClick={() => select(type)}
          className={cn(
            "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
            current === type
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-background text-muted-foreground hover:text-foreground"
          )}
        >
          {BOOK_TYPE_LABELS[type] ?? type}
        </button>
      ))}
    </div>
  )
}
