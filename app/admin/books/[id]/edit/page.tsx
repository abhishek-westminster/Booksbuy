"use client"

import { use } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { ArrowLeft, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { BookForm } from "@/components/admin/book-form"
import { useBook } from "@/hooks/use-books"
import { useUpdateBook } from "@/hooks/use-admin-books"
import type { BookInput } from "@/lib/validations/book"

export default function AdminEditBookPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = use(params)
  const router = useRouter()
  const { data: book, isLoading } = useBook(id)
  const updateBook = useUpdateBook()

  function handleSubmit(values: BookInput) {
    updateBook.mutate(
      { id, data: values as unknown as Record<string, unknown> },
      { onSuccess: () => router.push("/admin/books") }
    )
  }

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-muted-foreground">
        <Loader2 className="size-5 animate-spin" />
        Loading book...
      </div>
    )
  }

  if (!book) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-muted-foreground">Book not found.</p>
        <Button nativeButton={false} className="w-fit" render={<Link href="/admin/books" />}>
          Back to books
        </Button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <Button nativeButton={false} variant="ghost" size="icon-sm" render={<Link href="/admin/books" />}>
          <ArrowLeft />
          <span className="sr-only">Back</span>
        </Button>
        <h1 className="text-2xl font-bold tracking-tight">Edit Book</h1>
      </div>
      <div className="max-w-3xl rounded-xl border border-border bg-card p-6">
        <BookForm
          key={book.id}
          defaultValues={{
            title: book.title,
            author: book.author,
            classGrade: book.classGrade,
            stream: book.stream,
            subject: book.subject,
            bookType: book.bookType,
            condition: book.condition,
            originalPrice: book.originalPrice,
            stock: book.stock,
            description: book.description ?? "",
            frontCoverImage: book.frontCoverImage ?? undefined,
            backCoverImage: book.backCoverImage ?? undefined,
          }}
          submitLabel="Save changes"
          isSubmitting={updateBook.isPending}
          onSubmit={handleSubmit}
        />
      </div>
    </div>
  )
}
