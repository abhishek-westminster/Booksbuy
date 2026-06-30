import { Star } from "lucide-react"
import { cn } from "@/lib/utils"

export function StarRatingDisplay({
  rating,
  count,
  size = "sm",
  className,
}: {
  rating: number
  count?: number
  size?: "sm" | "md"
  className?: string
}) {
  if (!rating || rating <= 0 || (count !== undefined && count <= 0)) return null

  const dim = size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"
  const pct = Math.max(0, Math.min(100, (rating / 5) * 100))

  return (
    <div className={cn("flex items-center gap-1.5", className)}>
      <div className="relative inline-flex">
        <div className="flex text-muted-foreground/40">
          {[0, 1, 2, 3, 4].map((i) => (
            <Star key={i} className={cn(dim, "fill-current")} strokeWidth={0} />
          ))}
        </div>
        <div
          className="absolute inset-0 flex overflow-hidden text-amber-500"
          style={{ width: `${pct}%` }}
        >
          {[0, 1, 2, 3, 4].map((i) => (
            <Star key={i} className={cn(dim, "shrink-0 fill-current")} strokeWidth={0} />
          ))}
        </div>
      </div>
      {count !== undefined && (
        <span className="text-xs text-muted-foreground">({count})</span>
      )}
    </div>
  )
}
