"use client"

import { useRouter } from "next/navigation"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"
import { BookForm } from "@/components/admin/book-form"
import { useCreateBook } from "@/hooks/use-admin-books"
import type { BookInput } from "@/lib/validations/book"

export default function AdminAddBookPage() {
  const router = useRouter()
  const createBook = useCreateBook()

  function handleSubmit(values: BookInput) {
    createBook.mutate(values as unknown as Record<string, unknown>, {
      onSuccess: () => router.push("/admin/books"),
    })
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <Button nativeButton={false} variant="ghost" size="icon-sm" render={<Link href="/admin/books" />}>
          <ArrowLeft />
          <span className="sr-only">Back</span>
        </Button>
        <h1 className="text-2xl font-bold tracking-tight">Add Book</h1>
      </div>
      <div className="max-w-3xl rounded-xl border border-border bg-card p-6">
        <BookForm
          submitLabel="Create book"
          isSubmitting={createBook.isPending}
          onSubmit={handleSubmit}
        />
      </div>
    </div>
  )
}
