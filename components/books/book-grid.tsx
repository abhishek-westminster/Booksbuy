"use client"

import type { Book } from "@/app/generated/prisma/client"
import { cn } from "@/lib/utils"
import { BookCard } from "@/components/books/book-card"

export function BookGrid({
  books,
  className,
}: {
  books: Book[]
  className?: string
}) {
  return (
    <div className={cn("grid auto-rows-fr grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 lg:grid-cols-4", className)}>
      {books.map((book, i) => (
        <BookCard key={book.id} book={book} index={i} />
      ))}
    </div>
  )
}
