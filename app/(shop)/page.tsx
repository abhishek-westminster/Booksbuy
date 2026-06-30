"use client"

import Link from "next/link"
import { BookOpen, Truck, ShieldCheck, Wallet } from "lucide-react"
import { motion } from "motion/react"
import { Button } from "@/components/ui/button"
import { BookGrid } from "@/components/books/book-grid"
import { BookQuickView } from "@/components/books/book-quick-view"
import { useBooks, useBooksByIds } from "@/hooks/use-books"
import { useRecentlyViewed } from "@/hooks/use-recently-viewed"
import type { Book } from "@/app/generated/prisma/client"

const EASE = [0.22, 1, 0.36, 1] as const

export default function HomePage() {
  const { data } = useBooks({})
  const { ids } = useRecentlyViewed()
  const { data: recentBooks } = useBooksByIds(ids)

  const featured = (data?.data ?? []).slice(0, 8) as Book[]
  const recent = (recentBooks ?? []) as Book[]

  return (
    <div>
      <section className="mx-auto max-w-6xl px-4 py-16 md:px-6 md:py-24">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE }}
          className="flex flex-col items-center text-center"
        >
          <h1 className="max-w-2xl text-4xl font-bold tracking-tight md:text-5xl">
            Buy affordable Grade 11/12 used books
          </h1>
          <p className="mt-4 max-w-xl text-muted-foreground">
            Second-hand textbooks, guides, and notes for Science, Management, and Humanities streams. Delivery in Kathmandu Valley.
          </p>
          <Button nativeButton={false} size="lg" className="mt-8 h-11 px-8" render={<Link href="/books" />}>
            Browse Books
          </Button>
        </motion.div>

        <div className="mt-16 grid grid-cols-1 gap-6 sm:grid-cols-2">
          {[
            { label: "Class 11 Books", href: "/books?classLevel=ELEVEN", desc: "Science, Management & Humanities" },
            { label: "Class 12 Books", href: "/books?classLevel=TWELVE", desc: "Science, Management & Humanities" },
          ].map((panel, i) => (
            <motion.div
              key={panel.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 * (i + 1), ease: EASE }}
            >
              <Link
                href={panel.href}
                className="flex items-center justify-between rounded-xl border border-border bg-card p-6 shadow-card transition-shadow hover:shadow-lift"
              >
                <div className="flex items-center gap-4">
                  <BookOpen className="h-8 w-8 text-primary" />
                  <div>
                    <p className="text-lg font-bold">{panel.label}</p>
                    <p className="text-sm text-muted-foreground">{panel.desc}</p>
                  </div>
                </div>
                <span className="text-muted-foreground">&rarr;</span>
              </Link>
            </motion.div>
          ))}
        </div>

        <div className="mt-16 flex flex-wrap items-center justify-center gap-8">
          {[
            { icon: Truck, label: "Valley Delivery" },
            { icon: ShieldCheck, label: "Secure Payment" },
            { icon: Wallet, label: "Cash on Delivery" },
          ].map((badge) => (
            <div key={badge.label} className="flex items-center gap-2 text-sm text-muted-foreground">
              <badge.icon className="h-5 w-5 text-primary" />
              {badge.label}
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-8 md:px-6">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-2xl font-bold tracking-tight">Featured Books</h2>
          <Link href="/books" className="text-sm font-medium text-primary hover:underline">
            View all
          </Link>
        </div>
        {featured.length > 0 ? (
          <BookGrid books={featured} />
        ) : (
          <p className="text-sm text-muted-foreground">No books available right now.</p>
        )}
      </section>

      {recent.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 py-8 md:px-6">
          <h2 className="mb-6 text-2xl font-bold tracking-tight">Recently Viewed</h2>
          <BookGrid books={recent} />
        </section>
      )}

      <BookQuickView />
    </div>
  )
}
