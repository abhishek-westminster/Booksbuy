"use client"

import { useBookReviews } from "@/hooks/use-books"
import { Skeleton } from "@/components/ui/skeleton"
import { ReviewCard } from "@/components/reviews/review-card"

export function ReviewList({ bookId }: { bookId: string }) {
  const { data, isLoading } = useBookReviews(bookId)
  const reviews = (data?.data ?? []) as Array<{
    id: string
    customerName: string
    rating: number
    text?: string | null
    createdAt: string
  }>
  const total = data?.total ?? 0

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-24 w-full" />
        ))}
      </div>
    )
  }

  if (reviews.length === 0) {
    return <p className="text-sm text-muted-foreground">No reviews yet.</p>
  }

  return (
    <div>
      {reviews.map((review) => (
        <ReviewCard key={review.id} review={review} />
      ))}
      {total > reviews.length && (
        <p className="py-3 text-xs text-muted-foreground">
          Showing {reviews.length} of {total} reviews
        </p>
      )}
    </div>
  )
}
