"use client"

import Link from "next/link"
import { motion } from "motion/react"
import { Atom, Briefcase, Landmark } from "lucide-react"
import { ALL_STREAMS, STREAM_LABELS } from "@/lib/constants/taxonomy"

const STREAM_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  SCIENCE: Atom,
  MANAGEMENT: Briefcase,
  HUMANITIES: Landmark,
}

export function StreamPanels({ classLevel }: { classLevel: string }) {
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
      {ALL_STREAMS.map((stream, i) => {
        const Icon = STREAM_ICONS[stream] ?? Atom
        return (
          <motion.div
            key={stream}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: i * 0.08, ease: [0.22, 1, 0.36, 1] }}
          >
            <Link
              href={`/books?classLevel=${classLevel}&stream=${stream}`}
              className="flex flex-col items-center gap-3 rounded-xl border border-border bg-card p-6 text-center shadow-card transition-shadow hover:shadow-lift"
            >
              <Icon className="h-9 w-9 text-primary" />
              <span className="text-base font-bold">{STREAM_LABELS[stream]}</span>
            </Link>
          </motion.div>
        )
      })}
    </div>
  )
}
