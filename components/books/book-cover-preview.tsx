"use client"

import { useState } from "react"
import { motion, useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"
import { SUBJECT_LABELS, SUBJECT_COLORS, CLASS_LABELS } from "@/lib/constants/taxonomy"

type Size = "sm" | "md" | "lg"

const SIZE_CLASSES: Record<Size, string> = {
  sm: "w-28 md:w-32",
  md: "w-40 md:w-48",
  lg: "w-52 md:w-64",
}

const TRANSITION = { duration: 0.4, ease: [0.22, 1, 0.36, 1] as const }

export function BookCoverPreview({
  frontImage,
  backImage,
  title,
  classLevel,
  subject,
  size = "md",
  className,
}: {
  frontImage?: string | null
  backImage?: string | null
  title: string
  classLevel: string
  subject: string
  size?: Size
  className?: string
}) {
  const [showBack, setShowBack] = useState(false)
  const reduce = useReducedMotion()
  const hasBack = !!backImage
  const color = SUBJECT_COLORS[subject] ?? "#475569"
  const subjectLabel = SUBJECT_LABELS[subject] ?? subject
  const classLabel = CLASS_LABELS[classLevel] ?? classLevel

  return (
    <motion.div
      className={cn(
        "relative aspect-[2/3] shrink-0 cursor-pointer overflow-hidden rounded-lg shadow-book",
        SIZE_CLASSES[size],
        className
      )}
      whileHover={{ y: -4 }}
      transition={TRANSITION}
      onHoverStart={() => setShowBack(true)}
      onHoverEnd={() => setShowBack(false)}
      onClick={() => setShowBack((v) => !v)}
    >
      {frontImage ? (
        <div className="relative h-full w-full">
          <motion.img
            src={frontImage}
            alt={`${title} front cover`}
            className="absolute inset-0 h-full w-full object-cover"
            animate={
              reduce
                ? { opacity: showBack && hasBack ? 0 : 1 }
                : { x: showBack && hasBack ? -40 : 0, opacity: showBack && hasBack ? 0 : 1 }
            }
            transition={TRANSITION}
            draggable={false}
          />
          {hasBack && (
            <motion.img
              src={backImage!}
              alt={`${title} back cover`}
              className="absolute inset-0 h-full w-full object-cover"
              animate={reduce ? { opacity: showBack ? 1 : 0 } : { x: showBack ? 0 : 40, opacity: showBack ? 1 : 0 }}
              transition={TRANSITION}
              draggable={false}
            />
          )}
        </div>
      ) : (
        <div
          className="relative h-full w-full select-none p-3 text-white"
          style={{ backgroundColor: color }}
        >
          <div className="absolute left-0 top-0 h-full w-2.5 bg-black/25" />
          <div className="ml-2 flex h-full flex-col justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-wider opacity-80">
              {subjectLabel}
            </span>
            <span className="line-clamp-4 text-sm font-bold leading-tight">{title}</span>
            <span className="text-xs font-medium opacity-80">{classLabel}</span>
          </div>
        </div>
      )}
    </motion.div>
  )
}
