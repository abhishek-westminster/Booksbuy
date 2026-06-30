import { cn } from "@/lib/utils"
import { STREAM_LABELS, STREAM_COLORS } from "@/lib/constants/taxonomy"

export function StreamBadge({ stream, className }: { stream: string; className?: string }) {
  const label = STREAM_LABELS[stream] ?? stream
  const color = STREAM_COLORS[stream] ?? "bg-muted text-muted-foreground border-border"
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium",
        color,
        className
      )}
    >
      {label}
    </span>
  )
}
