"use client"

import Link from "next/link"
import { motion } from "motion/react"
import { Eye, ShoppingCart } from "lucide-react"
import type { Book } from "@/app/generated/prisma/client"
import { cn } from "@/lib/utils"
import { SUBJECT_LABELS } from "@/lib/constants/taxonomy"
import { useUiStore } from "@/stores/use-ui-store"
import { useCartStore } from "@/stores/use-cart-store"
import { Button } from "@/components/ui/button"
import { BookCoverPreview } from "@/components/books/book-cover-preview"
import { ClassBadge } from "@/components/books/class-badge"
import { StreamBadge } from "@/components/books/stream-badge"
import { ConditionBadge } from "@/components/books/condition-badge"
import { Price } from "@/components/books/price"
import { StarRatingDisplay } from "@/components/reviews/star-rating-display"

export function BookCard({ book, index = 0 }: { book: Book; index?: number }) {
  const setQuickViewBookId = useUiStore((s) => s.setQuickViewBookId)
  const openCart = useUiStore((s) => s.openCart)
  const addToCart = useCartStore((s) => s.addToCart)
  const inStock = book.stock > 0
  const avgRating = book.ratingCount > 0 ? book.ratingSum / book.ratingCount : 0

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
    })
    openCart()
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ scale: 1 }}
      transition={{
        duration: 0.4,
        delay: Math.min(index * 0.04, 0.3),
        ease: [0.22, 1, 0.36, 1],
      }}
      className="group flex h-full flex-col gap-3 rounded-xl border border-border bg-card p-3 shadow-card"
    >
      <Link href={`/books/${book.id}`} className="flex justify-center">
        <BookCoverPreview
          frontImage={book.frontCoverImage}
          backImage={book.backCoverImage}
          title={book.title}
          classLevel={book.classGrade}
          subject={book.subject}
          size="sm"
        />
      </Link>

      <div className="flex flex-1 flex-col gap-2">
        <Link
          href={`/books/${book.id}`}
          className="line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-snug hover:text-primary"
        >
          {book.title}
        </Link>
        <span className="line-clamp-1 text-xs text-muted-foreground">{book.author}</span>

        <div className="flex flex-wrap items-center gap-1.5">
          <ClassBadge classGrade={book.classGrade} />
          <StreamBadge stream={book.stream} />
        </div>

        <span className="text-xs text-muted-foreground">{SUBJECT_LABELS[book.subject] ?? book.subject}</span>

        <ConditionBadge condition={book.condition} />

        <div className="min-h-[1.25rem]">
          {book.ratingCount > 0 && (
            <StarRatingDisplay rating={avgRating} count={book.ratingCount} />
          )}
        </div>

        <Price price={book.price} originalPrice={book.originalPrice} />

        <span
          className={cn(
            "text-xs font-medium",
            inStock ? "text-emerald-600" : "text-rose-600"
          )}
        >
          {inStock ? "In stock" : "Out of stock"}
        </span>
      </div>

      <div className="mt-auto flex items-center gap-2 pt-1">
        <Button
          size="sm"
          className="flex-1 bg-emerald-600 text-white transition-transform hover:scale-105 hover:bg-emerald-700 active:scale-95"
          disabled={!inStock}
          onClick={handleAddToCart}
        >
          <ShoppingCart />
          Add to cart
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Quick view"
          onClick={() => setQuickViewBookId(book.id)}
        >
          <Eye />
        </Button>
      </div>
    </motion.div>
  )
}
