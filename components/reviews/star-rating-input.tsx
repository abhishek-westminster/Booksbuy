"use client"

import { useRef, useState } from "react"
import { Star } from "lucide-react"
import { cn } from "@/lib/utils"

export function StarRatingInput({
  value,
  onChange,
  className,
}: {
  value: number
  onChange: (val: number) => void
  className?: string
}) {
  const [hover, setHover] = useState<number | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const display = hover ?? value

  function handleMove(e: React.MouseEvent) {
    const el = containerRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const x = e.clientX - rect.left
    const segment = Math.max(0, Math.min(10, Math.ceil((x / rect.width) * 10)))
    setHover(segment * 0.5)
  }

  function handleLeave() {
    setHover(null)
  }

  function handleClick(e: React.MouseEvent) {
    const el = containerRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const x = e.clientX - rect.left
    const segment = Math.max(1, Math.min(10, Math.ceil((x / rect.width) * 10)))
    onChange(segment * 0.5)
  }

  return (
    <div
      ref={containerRef}
      className={cn("relative inline-flex cursor-pointer", className)}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      onClick={handleClick}
      role="slider"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={5}
      aria-label="Rating"
    >
      <div className="flex text-muted-foreground/40">
        {[0, 1, 2, 3, 4].map((i) => (
          <Star key={i} className="h-6 w-6 fill-current" strokeWidth={0} />
        ))}
      </div>
      <div
        className="absolute inset-0 flex overflow-hidden text-amber-500"
        style={{ width: `${(display / 5) * 100}%` }}
      >
        {[0, 1, 2, 3, 4].map((i) => (
          <Star key={i} className="h-6 w-6 shrink-0 fill-current" strokeWidth={0} />
        ))}
      </div>
    </div>
  )
}
