import { StarRatingDisplay } from "@/components/reviews/star-rating-display"

type ReviewCardProps = {
  review: {
    customerName: string
    rating: number
    text?: string | null
    createdAt: string | Date
  }
}

export function ReviewCard({ review }: ReviewCardProps) {
  const date = new Date(review.createdAt)
  const formatted = date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  })

  return (
    <div className="border-b border-border py-4 last:border-0">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium">{review.customerName}</span>
        <span className="text-xs text-muted-foreground">{formatted}</span>
      </div>
      <div className="mt-1">
        <StarRatingDisplay rating={review.rating} size="sm" />
      </div>
      {review.text && <p className="mt-2 text-sm text-muted-foreground">{review.text}</p>}
    </div>
  )
}
