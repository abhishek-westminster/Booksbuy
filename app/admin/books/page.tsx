"use client"

import { useState } from "react"
import Link from "next/link"
import { Plus, Pencil, Trash2, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useAdminBooks, useDeleteBook } from "@/hooks/use-admin-books"
import {
  CLASS_LABELS,
  STREAM_LABELS,
  SUBJECT_LABELS,
  BOOK_TYPE_LABELS,
  CONDITION_LABELS,
} from "@/lib/constants/taxonomy"
import { formatNpr } from "@/lib/format"

type Book = {
  id: string
  title: string
  author: string
  classGrade: string
  stream: string
  subject: string
  bookType: string
  condition: string
  price: number
  stock: number
}

export default function AdminBooksPage() {
  const { data, isLoading } = useAdminBooks()
  const deleteBook = useDeleteBook()
  const [toDelete, setToDelete] = useState<Book | null>(null)

  const books: Book[] = data?.data ?? []

  function confirmDelete() {
    if (!toDelete) return
    deleteBook.mutate(toDelete.id, {
      onSuccess: () => setToDelete(null),
    })
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Manage Books</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {data?.total ?? 0} total books
          </p>
        </div>
        <Button nativeButton={false} render={<Link href="/admin/books/new" />}>
          <Plus />
          Add Book
        </Button>
      </div>

      <div className="rounded-xl border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>Class</TableHead>
              <TableHead>Stream</TableHead>
              <TableHead>Subject</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Condition</TableHead>
              <TableHead>Price</TableHead>
              <TableHead>Stock</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={9} className="py-10 text-center text-muted-foreground">
                  <Loader2 className="mx-auto size-5 animate-spin" />
                </TableCell>
              </TableRow>
            ) : books.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="py-10 text-center text-muted-foreground">
                  No books yet. Click “Add Book” to create one.
                </TableCell>
              </TableRow>
            ) : (
              books.map((book) => (
                <TableRow key={book.id}>
                  <TableCell className="max-w-[16rem] truncate font-medium">
                    {book.title}
                  </TableCell>
                  <TableCell>{CLASS_LABELS[book.classGrade] ?? book.classGrade}</TableCell>
                  <TableCell>{STREAM_LABELS[book.stream] ?? book.stream}</TableCell>
                  <TableCell>{SUBJECT_LABELS[book.subject] ?? book.subject}</TableCell>
                  <TableCell>{BOOK_TYPE_LABELS[book.bookType] ?? book.bookType}</TableCell>
                  <TableCell>{CONDITION_LABELS[book.condition] ?? book.condition}</TableCell>
                  <TableCell>{formatNpr(book.price)}</TableCell>
                  <TableCell>
                    <span className={book.stock <= 2 ? "font-medium text-destructive" : ""}>
                      {book.stock}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="outline"
                        size="icon-sm"
                        render={<Link href={`/admin/books/${book.id}/edit`} />}
                      >
                        <Pencil />
                        <span className="sr-only">Edit</span>
                      </Button>
                      <Button
                        variant="destructive"
                        size="icon-sm"
                        onClick={() => setToDelete(book)}
                      >
                        <Trash2 />
                        <span className="sr-only">Delete</span>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={!!toDelete} onOpenChange={(open) => !open && setToDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete book?</DialogTitle>
            <DialogDescription>
              This will soft-delete “{toDelete?.title}”. It will no longer appear in
              the store, but the record is kept.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setToDelete(null)}
              disabled={deleteBook.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={confirmDelete}
              disabled={deleteBook.isPending}
            >
              {deleteBook.isPending && <Loader2 className="animate-spin" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
