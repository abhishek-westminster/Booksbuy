import { formatNpr } from "@/lib/format"
import { cn } from "@/lib/utils"

export function Price({
  price,
  originalPrice,
  className,
}: {
  price: number
  originalPrice: number
  className?: string
}) {
  const discount = originalPrice > price ? Math.round(((originalPrice - price) / originalPrice) * 100) : 0
  return (
    <div className={cn("flex flex-wrap items-baseline gap-2", className)}>
      <span className="text-base font-semibold text-foreground">{formatNpr(price)}</span>
      {originalPrice > price && (
        <>
          <span className="text-xs text-muted-foreground line-through">{formatNpr(originalPrice)}</span>
          <span className="inline-flex items-center rounded-full bg-emerald-50 px-1.5 py-0.5 text-xs font-medium text-emerald-700">
            {discount}% off
          </span>
        </>
      )}
    </div>
  )
}
