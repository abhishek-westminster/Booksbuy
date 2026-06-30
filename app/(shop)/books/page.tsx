"use client"

import { Suspense } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { AnimatePresence, motion } from "motion/react"
import { ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { FlowBreadcrumb } from "@/components/guided-flow/flow-breadcrumb"
import { ClassPanels } from "@/components/guided-flow/class-panels"
import { StreamPanels } from "@/components/guided-flow/stream-panels"
import { SubjectPanels } from "@/components/guided-flow/subject-panels"
import { BookTypeFilter } from "@/components/books/book-type-filter"
import { BookGrid } from "@/components/books/book-grid"
import { BookQuickView } from "@/components/books/book-quick-view"
import { useBooks } from "@/hooks/use-books"
import type { Book } from "@/app/generated/prisma/client"

const EASE = [0.22, 1, 0.36, 1] as const

export default function BooksPage() {
  return (
    <Suspense fallback={<BooksSkeleton />}>
      <BooksContent />
    </Suspense>
  )
}

function BooksSkeleton() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 md:px-6">
      <Skeleton className="h-8 w-40" />
      <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-72 w-full rounded-xl" />
        ))}
      </div>
    </div>
  )
}

function BooksContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const classLevel = searchParams.get("classLevel") ?? undefined
  const stream = searchParams.get("stream") ?? undefined
  const subject = searchParams.get("subject") ?? undefined
  const bookType = searchParams.get("bookType") ?? undefined

  const step = subject ? 4 : stream ? 3 : classLevel ? 2 : 1

  const { data, isLoading } = useBooks(
    step === 4
      ? { classGrade: classLevel, stream, subject, bookType: bookType || undefined }
      : {}
  )
  const books = (data?.data ?? []) as Book[]

  function goBack() {
    if (subject) {
      const params = new URLSearchParams()
      params.set("classLevel", classLevel!)
      params.set("stream", stream!)
      router.push(`/books?${params.toString()}`)
    } else if (stream) {
      const params = new URLSearchParams()
      params.set("classLevel", classLevel!)
      router.push(`/books?${params.toString()}`)
    } else if (classLevel) {
      router.push("/books")
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 md:px-6">
      <div className="mb-6 flex items-center gap-4">
        {step > 1 && (
          <Button variant="ghost" size="icon" onClick={goBack} aria-label="Back">
            <ArrowLeft />
          </Button>
        )}
        <FlowBreadcrumb classLevel={classLevel} stream={stream} subject={subject} />
      </div>

      <AnimatePresence mode="wait">
        {step === 1 && (
          <motion.div
            key="step-1"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.3, ease: EASE }}
          >
            <h1 className="mb-6 text-2xl font-bold tracking-tight">Choose a class</h1>
            <ClassPanels />
          </motion.div>
        )}

        {step === 2 && (
          <motion.div
            key="step-2"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.3, ease: EASE }}
          >
            <h1 className="mb-6 text-2xl font-bold tracking-tight">Choose a stream</h1>
            <StreamPanels classLevel={classLevel!} />
          </motion.div>
        )}

        {step === 3 && (
          <motion.div
            key="step-3"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.3, ease: EASE }}
          >
            <h1 className="mb-6 text-2xl font-bold tracking-tight">Choose a subject</h1>
            <SubjectPanels classLevel={classLevel!} stream={stream!} />
          </motion.div>
        )}

        {step === 4 && (
          <motion.div
            key="step-4"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.3, ease: EASE }}
          >
            <div className="mb-6 flex flex-col gap-4">
              <h1 className="text-2xl font-bold tracking-tight">Available books</h1>
              <BookTypeFilter classLevel={classLevel!} stream={stream!} subject={subject!} />
            </div>
            {isLoading ? (
              <div className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
                {Array.from({ length: 8 }).map((_, i) => (
                  <Skeleton key={i} className="h-72 w-full rounded-xl" />
                ))}
              </div>
            ) : books.length > 0 ? (
              <BookGrid books={books} />
            ) : (
              <p className="text-sm text-muted-foreground">No books found for this selection.</p>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <BookQuickView />
    </div>
  )
}
