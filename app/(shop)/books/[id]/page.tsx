"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { motion } from "motion/react"
import { toast } from "sonner"
import { Minus, Plus, ShoppingCart, Truck } from "lucide-react"
import type { Book } from "@/app/generated/prisma/client"
import { cn } from "@/lib/utils"
import { SUBJECT_LABELS } from "@/lib/constants/taxonomy"
import { DELIVERY_FEE, FREE_DELIVERY_THRESHOLD } from "@/lib/constants/delivery"
import { useUiStore } from "@/stores/use-ui-store"
import { useCartStore } from "@/stores/use-cart-store"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { BookCoverPreview } from "@/components/books/book-cover-preview"
import { ClassBadge } from "@/components/books/class-badge"
import { StreamBadge } from "@/components/books/stream-badge"
import { ConditionBadge } from "@/components/books/condition-badge"
import { Price } from "@/components/books/price"
import { StarRatingDisplay } from "@/components/reviews/star-rating-display"
import { ReviewList } from "@/components/reviews/review-list"
import { BookCard } from "@/components/books/book-card"
import { useBook, useBooks } from "@/hooks/use-books"
import { useRecentlyViewed } from "@/hooks/use-recently-viewed"

export default function BookDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { data: book, isLoading, isError } = useBook(id)
  const { addRecentlyViewed } = useRecentlyViewed()

  useEffect(() => {
    if (book?.id) addRecentlyViewed(book.id)
  }, [book?.id, addRecentlyViewed])

  if (isLoading) return <DetailSkeleton />

  if (isError || !book) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-20 text-center md:px-6">
        <h1 className="text-2xl font-bold">Book not found</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          The book you are looking for is unavailable.
        </p>
        <Button nativeButton={false} className="mt-6" render={<Link href="/books" />}>Browse books</Button>
      </div>
    )
  }

  return <DetailBody book={book as Book} />
}

function DetailBody({ book }: { book: Book }) {
  const [qty, setQty] = useState(1)
  const inStock = book.stock > 0
  const avgRating = book.ratingCount > 0 ? book.ratingSum / book.ratingCount : 0
  const openCart = useUiStore((s) => s.openCart)
  const addToCart = useCartStore((s) => s.addToCart)

  const { data: relatedData } = useBooks({
    classGrade: book.classGrade,
    stream: book.stream,
    subject: book.subject,
  })
  const related = ((relatedData?.data ?? []) as Book[]).filter((b) => b.id !== book.id).slice(0, 6)

  const dec = () => setQty((q) => Math.max(1, q - 1))
  const inc = () => setQty((q) => Math.min(book.stock, q + 1))

  const handleAddToCart = () => {
    addToCart({
      id: book.id,
      title: book.title,
      price: book.price,
      originalPrice: book.originalPrice,
      stock: book.stock,
      frontCoverImage: book.frontCoverImage,
      backCoverImage: book.backCoverImage,
      classGrade: book.classGrade,
      stream: book.stream,
      subject: book.subject,
    }, qty)
    toast.success("Added to cart")
    openCart()
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 md:px-6">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="grid gap-8 md:grid-cols-2"
      >
        <div className="flex justify-center md:justify-start">
          <BookCoverPreview
            frontImage={book.frontCoverImage}
            backImage={book.backCoverImage}
            title={book.title}
            classLevel={book.classGrade}
            subject={book.subject}
            size="lg"
          />
        </div>

        <div className="flex flex-col gap-4">
          <h1 className="text-2xl font-bold tracking-tight">{book.title}</h1>
          <span className="text-sm text-muted-foreground">by {book.author}</span>

          <div className="flex flex-wrap items-center gap-1.5">
            <ClassBadge classGrade={book.classGrade} />
            <StreamBadge stream={book.stream} />
            <ConditionBadge condition={book.condition} />
            <span className="inline-flex items-center rounded-full border border-border bg-background px-2 py-0.5 text-xs font-medium text-foreground">
              {SUBJECT_LABELS[book.subject] ?? book.subject}
            </span>
          </div>

          {book.ratingCount > 0 && <StarRatingDisplay rating={avgRating} count={book.ratingCount} size="md" />}

          <Price price={book.price} originalPrice={book.originalPrice} className="text-lg" />

          <span
            className={cn(
              "text-sm font-medium",
              inStock ? "text-emerald-600" : "text-rose-600"
            )}
          >
            {inStock ? "In stock" : "Out of stock"}
          </span>

          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Truck className="h-4 w-4 text-primary" />
            Delivery in Kathmandu Valley · 2-3 business days
          </div>

          {inStock && (
            <div className="flex items-center gap-3">
              <div className="flex items-center rounded-lg border border-border">
                <Button variant="ghost" size="icon-sm" onClick={dec} disabled={qty <= 1} aria-label="Decrease">
                  <Minus />
                </Button>
                <span className="w-10 text-center text-sm font-medium">{qty}</span>
                <Button variant="ghost" size="icon-sm" onClick={inc} disabled={qty >= book.stock} aria-label="Increase">
                  <Plus />
                </Button>
              </div>
              <span className="text-xs text-muted-foreground">
                Delivery fee Rs. {DELIVERY_FEE} · Free over Rs. {FREE_DELIVERY_THRESHOLD.toLocaleString("en-IN")}
              </span>
            </div>
          )}

          <Button
            size="lg"
            className="bg-emerald-600 text-white hover:bg-emerald-700"
            disabled={!inStock}
            onClick={handleAddToCart}
          >
            <ShoppingCart />
            Add to cart
          </Button>

          {book.description && (
            <div className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {book.description}
            </div>
          )}
        </div>
      </motion.div>

      <section className="mt-16">
        <div className="mb-6 flex items-center gap-3">
          <h2 className="text-xl font-semibold tracking-tight">Reviews</h2>
          {book.ratingCount > 0 && (
            <div className="flex items-center gap-2">
              <StarRatingDisplay rating={avgRating} count={book.ratingCount} size="md" />
            </div>
          )}
        </div>
        <ReviewList bookId={book.id} />
      </section>

      {related.length > 0 && (
        <section className="mt-16">
          <h2 className="mb-6 text-xl font-semibold tracking-tight">Related books</h2>
          <div className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-4">
            {related.map((b, i) => (
              <div key={b.id} className="w-60 shrink-0">
                <BookCard book={b} index={i} />
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

function DetailSkeleton() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 md:px-6">
      <div className="grid gap-8 md:grid-cols-2">
        <Skeleton className="mx-auto aspect-[2/3] w-52 rounded-lg md:w-64" />
        <div className="flex flex-col gap-4">
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-6 w-1/2" />
          <Skeleton className="h-10 w-1/3" />
          <Skeleton className="h-20 w-full" />
        </div>
      </div>
    </div>
  )
}
