"use client"

import { useRouter } from "next/navigation"
import { ShoppingCart, X } from "lucide-react"
import type { Book } from "@/app/generated/prisma/client"
import { useUiStore } from "@/stores/use-ui-store"
import { useCartStore, type CartItem } from "@/stores/use-cart-store"
import { useBook } from "@/hooks/use-books"
import { SUBJECT_LABELS } from "@/lib/constants/taxonomy"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { BookCoverPreview } from "@/components/books/book-cover-preview"
import { ClassBadge } from "@/components/books/class-badge"
import { StreamBadge } from "@/components/books/stream-badge"
import { ConditionBadge } from "@/components/books/condition-badge"
import { Price } from "@/components/books/price"
import { StarRatingDisplay } from "@/components/reviews/star-rating-display"
import { AnimatePresence, motion } from "motion/react"
import { useEffect } from "react"

export function BookQuickView() {
  const quickViewBookId = useUiStore((s) => s.quickViewBookId)
  const setQuickViewBookId = useUiStore((s) => s.setQuickViewBookId)
  const openCart = useUiStore((s) => s.openCart)
  const addToCart = useCartStore((s) => s.addToCart)
  const { data: book, isLoading } = useBook(quickViewBookId ?? "")

  const open = !!quickViewBookId

  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden"
    } else {
      document.body.style.overflow = ""
    }
    return () => {
      document.body.style.overflow = ""
    }
  }, [open])

  const handleClose = () => setQuickViewBookId(null)

  const handleAddToCart = (book: Book) => {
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
    })
    setQuickViewBookId(null)
    openCart()
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm"
          onClick={handleClose}
        >
          <motion.div
            initial={{ scale: 0.95, opacity: 0, y: 10 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 10 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="relative w-full max-w-lg rounded-xl bg-background p-5 shadow-lift"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={handleClose}
              className="absolute right-3 top-3 z-10 rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>

            {isLoading || !book ? (
              <div className="flex gap-4">
                <Skeleton className="aspect-[2/3] w-32 shrink-0" />
                <div className="flex flex-1 flex-col gap-2">
                  <Skeleton className="h-5 w-3/4" />
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-20 w-full" />
                </div>
              </div>
            ) : (
              <QuickViewBody book={book as Book} onAddToCart={handleAddToCart} onViewDetails={() => {
                setQuickViewBookId(null)
                window.location.href = `/books/${book.id}`
              }} />
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function QuickViewBody({
  book,
  onAddToCart,
  onViewDetails,
}: {
  book: Book
  onAddToCart: (book: Book) => void
  onViewDetails: () => void
}) {
  const inStock = book.stock > 0
  const avgRating = book.ratingCount > 0 ? book.ratingSum / book.ratingCount : 0

  return (
    <div className="flex flex-col gap-4 sm:flex-row">
      <BookCoverPreview
        frontImage={book.frontCoverImage}
        backImage={book.backCoverImage}
        title={book.title}
        classLevel={book.classGrade}
        subject={book.subject}
        size="md"
        className="mx-auto sm:mx-0"
      />
      <div className="flex flex-1 flex-col gap-2">
        <div>
          <h2 className="text-lg font-bold leading-snug">{book.title}</h2>
          <p className="text-xs text-muted-foreground">by {book.author}</p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <ClassBadge classGrade={book.classGrade} />
          <StreamBadge stream={book.stream} />
          <ConditionBadge condition={book.condition} />
        </div>

        <span className="text-xs text-muted-foreground">
          {SUBJECT_LABELS[book.subject] ?? book.subject}
        </span>

        {book.ratingCount > 0 && <StarRatingDisplay rating={avgRating} count={book.ratingCount} />}

        <Price price={book.price} originalPrice={book.originalPrice} />

        <span
          className={
            inStock ? "text-xs font-medium text-emerald-600" : "text-xs font-medium text-rose-600"
          }
        >
          {inStock ? "In stock" : "Out of stock"}
        </span>

        <div className="mt-2 flex flex-col gap-2">
          <Button
            className="bg-emerald-600 text-white transition-transform hover:scale-105 hover:bg-emerald-700 active:scale-95"
            disabled={!inStock}
            onClick={() => onAddToCart(book)}
          >
            <ShoppingCart />
            Add to cart
          </Button>
          <Button variant="outline" onClick={onViewDetails}>
            View full details
          </Button>
        </div>
      </div>
    </div>
  )
}
