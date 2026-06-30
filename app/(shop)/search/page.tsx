"use client"

import { Suspense, useState } from "react"
import { useSearchParams } from "next/navigation"
import { Search } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { BookGrid } from "@/components/books/book-grid"
import { BookQuickView } from "@/components/books/book-quick-view"
import { useBooks } from "@/hooks/use-books"
import type { Book } from "@/app/generated/prisma/client"

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-6xl px-4 py-12 md:px-6"><Skeleton className="h-10 w-full max-w-md" /></div>}>
      <SearchContent />
    </Suspense>
  )
}

function SearchContent() {
  const searchParams = useSearchParams()
  const initial = searchParams.get("q") ?? ""
  const [query, setQuery] = useState(initial)
  const { data, isLoading, isFetching } = useBooks(query ? { search: query } : {})

  const books = (data?.data ?? []) as Book[]

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 md:px-6">
      <h1 className="mb-6 text-2xl font-bold tracking-tight">Search books</h1>

      <div className="relative mb-8 max-w-md">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by title or author..."
          className="pl-9"
          autoFocus
        />
      </div>

      {!query && (
        <p className="text-sm text-muted-foreground">Start typing to search for books.</p>
      )}

      {query && (isLoading || isFetching) && (
        <div className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-72 w-full rounded-xl" />
          ))}
        </div>
      )}

      {query && !isLoading && !isFetching && books.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No books found for &ldquo;{query}&rdquo;.
        </p>
      )}

      {query && !isFetching && books.length > 0 && <BookGrid books={books} />}

      <BookQuickView />
    </div>
  )
}
