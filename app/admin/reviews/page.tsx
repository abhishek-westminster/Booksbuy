"use client"

import { useState } from "react"
import { Loader2, Eye, EyeOff, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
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
import { StarRatingDisplay } from "@/components/reviews/star-rating-display"
import {
  useAdminReviews,
  useToggleReviewHidden,
  useDeleteReview,
} from "@/hooks/use-admin-reviews"

const FILTERS = [
  { key: "ALL", label: "All" },
  { key: "VISIBLE", label: "Visible" },
  { key: "HIDDEN", label: "Hidden" },
] as const

type Review = {
  id: string
  bookId: string
  customerName: string
  rating: number
  text: string | null
  hidden: boolean
  createdAt: string
  book: { id: string; title: string } | null
}

export default function AdminReviewsPage() {
  const [filter, setFilter] = useState<string>("ALL")
  const hidden =
    filter === "VISIBLE" ? false : filter === "HIDDEN" ? true : undefined
  const { data, isLoading } = useAdminReviews(hidden)
  const toggleHidden = useToggleReviewHidden()
  const deleteReview = useDeleteReview()
  const [toDelete, setToDelete] = useState<Review | null>(null)
  const reviews: Review[] = data ?? []

  function confirmDelete() {
    if (!toDelete) return
    deleteReview.mutate(toDelete.id, {
      onSuccess: () => setToDelete(null),
    })
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Reviews Moderation
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {reviews.length} review{reviews.length === 1 ? "" : "s"}
        </p>
      </div>

      <div className="flex flex-wrap gap-1">
        {FILTERS.map((f) => (
          <Button
            key={f.key}
            variant={filter === f.key ? "default" : "outline"}
            size="sm"
            onClick={() => setFilter(f.key)}
          >
            {f.label}
          </Button>
        ))}
      </div>

      <div className="rounded-xl border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Book</TableHead>
              <TableHead>Reviewer</TableHead>
              <TableHead>Rating</TableHead>
              <TableHead>Review</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="py-10 text-center text-muted-foreground"
                >
                  <Loader2 className="mx-auto size-5 animate-spin" />
                </TableCell>
              </TableRow>
            ) : reviews.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="py-10 text-center text-muted-foreground"
                >
                  No reviews found.
                </TableCell>
              </TableRow>
            ) : (
              reviews.map((review) => (
                <TableRow key={review.id}>
                  <TableCell className="max-w-[14rem] truncate font-medium">
                    {review.book?.title ?? "Unknown book"}
                  </TableCell>
                  <TableCell>{review.customerName}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5">
                      <StarRatingDisplay rating={review.rating} />
                      <span className="text-xs text-muted-foreground">
                        {review.rating.toFixed(1)}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="max-w-[20rem] truncate text-muted-foreground">
                    {review.text ?? "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {new Date(review.createdAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                    })}
                  </TableCell>
                  <TableCell>
                    {review.hidden ? (
                      <Badge
                        variant="outline"
                        className="border-amber-200 bg-amber-50 text-amber-700"
                      >
                        Hidden
                      </Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        className="border-emerald-200 bg-emerald-50 text-emerald-700"
                      >
                        Visible
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="outline"
                        size="icon-sm"
                        onClick={() =>
                          toggleHidden.mutate({
                            id: review.id,
                            hidden: !review.hidden,
                          })
                        }
                        disabled={toggleHidden.isPending}
                        title={review.hidden ? "Show review" : "Hide review"}
                      >
                        {review.hidden ? <Eye /> : <EyeOff />}
                        <span className="sr-only">
                          {review.hidden ? "Show review" : "Hide review"}
                        </span>
                      </Button>
                      <Button
                        variant="destructive"
                        size="icon-sm"
                        onClick={() => setToDelete(review)}
                      >
                        <Trash2 />
                        <span className="sr-only">Delete review</span>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog
        open={!!toDelete}
        onOpenChange={(open) => !open && setToDelete(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete review?</DialogTitle>
            <DialogDescription>
              This permanently deletes the review by “{toDelete?.customerName}”.
              The book&apos;s rating will be recalculated.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setToDelete(null)}
              disabled={deleteReview.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={confirmDelete}
              disabled={deleteReview.isPending}
            >
              {deleteReview.isPending && (
                <Loader2 className="animate-spin" />
              )}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
