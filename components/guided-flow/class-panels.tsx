"use client"

import Link from "next/link"
import { motion } from "motion/react"
import { BookOpen } from "lucide-react"
import { CLASS_LABELS } from "@/lib/constants/taxonomy"

const CLASSES = ["ELEVEN", "TWELVE"] as const

export function ClassPanels() {
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
      {CLASSES.map((cls, i) => (
        <motion.div
          key={cls}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: i * 0.08, ease: [0.22, 1, 0.36, 1] }}
        >
          <Link
            href={`/books?classLevel=${cls}`}
            className="flex items-center justify-between rounded-xl border border-border bg-card p-6 shadow-card transition-shadow hover:shadow-lift"
          >
            <div className="flex items-center gap-4">
              <BookOpen className="h-8 w-8 text-primary" />
              <div>
                <p className="text-lg font-bold">{CLASS_LABELS[cls]}</p>
                <p className="text-sm text-muted-foreground">Science, Management & Humanities</p>
              </div>
            </div>
            <span className="text-muted-foreground">&rarr;</span>
          </Link>
        </motion.div>
      ))}
    </div>
  )
}
