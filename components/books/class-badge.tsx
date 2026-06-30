import { cn } from "@/lib/utils"
import { CLASS_LABELS } from "@/lib/constants/taxonomy"

export function ClassBadge({ classGrade, className }: { classGrade: string; className?: string }) {
  const label = CLASS_LABELS[classGrade] ?? classGrade
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border border-border bg-background px-2 py-0.5 text-xs font-medium text-foreground",
        className
      )}
    >
      {label}
    </span>
  )
}
