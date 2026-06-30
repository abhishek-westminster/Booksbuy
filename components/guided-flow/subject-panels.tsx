"use client"

import Link from "next/link"
import { motion } from "motion/react"
import { BookOpen } from "lucide-react"
import { STREAM_SUBJECTS, SUBJECT_LABELS } from "@/lib/constants/taxonomy"

export function SubjectPanels({ classLevel, stream }: { classLevel: string; stream: string }) {
  const subjects = STREAM_SUBJECTS[stream] ?? []

  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
      {subjects.map((subject, i) => (
        <motion.div
          key={subject}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: Math.min(i * 0.04, 0.3), ease: [0.22, 1, 0.36, 1] }}
        >
          <Link
            href={`/books?classLevel=${classLevel}&stream=${stream}&subject=${subject}`}
            className="flex flex-col items-center gap-2 rounded-xl border border-border bg-card p-4 text-center shadow-card transition-shadow hover:shadow-lift"
          >
            <BookOpen className="h-6 w-6 text-primary" />
            <span className="text-sm font-medium">{SUBJECT_LABELS[subject] ?? subject}</span>
          </Link>
        </motion.div>
      ))}
    </div>
  )
}
