import { cn } from "@/lib/utils"
import { CONDITION_LABELS, CONDITION_COLORS } from "@/lib/constants/taxonomy"

export function ConditionBadge({ condition, className }: { condition: string; className?: string }) {
  const label = CONDITION_LABELS[condition] ?? condition
  const color = CONDITION_COLORS[condition] ?? "bg-muted text-muted-foreground border-border"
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
