"use client"

import { motion } from "motion/react"
import { Minus, Plus, Trash2 } from "lucide-react"
import Image from "next/image"
import { formatNpr } from "@/lib/format"
import { CLASS_LABELS, SUBJECT_LABELS } from "@/lib/constants/taxonomy"
import { Button } from "@/components/ui/button"
import { useCartStore, type CartItem } from "@/stores/use-cart-store"

export function CartRow({ item }: { item: CartItem }) {
  const updateQuantity = useCartStore((s) => s.updateQuantity)
  const removeFromCart = useCartStore((s) => s.removeFromCart)

  const dec = () => updateQuantity(item.bookId, item.quantity - 1)
  const inc = () => updateQuantity(item.bookId, Math.min(item.quantity + 1, item.book.stock))

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: 24 }}
      transition={{ type: "spring", stiffness: 320, damping: 30 }}
      className="flex gap-3 py-3"
    >
      <div className="relative h-24 w-16 shrink-0 overflow-hidden rounded-md bg-muted">
        {item.book.frontCoverImage ? (
          <Image
            src={item.book.frontCoverImage}
            alt={item.book.title}
            fill
            sizes="64px"
            className="object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-[10px] text-muted-foreground">
            No cover
          </div>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <p className="line-clamp-2 text-sm font-semibold leading-snug">{item.book.title}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {CLASS_LABELS[item.book.classGrade] ?? item.book.classGrade}
          {" · "}
          {SUBJECT_LABELS[item.book.subject] ?? item.book.subject}
        </p>
        <p className="mt-1 text-sm font-semibold text-foreground">
          {formatNpr(item.book.price)}
        </p>

        <div className="mt-auto flex items-center justify-between pt-2">
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon-xs"
              onClick={dec}
              disabled={item.quantity <= 1}
            >
              <Minus />
            </Button>
            <span className="w-7 text-center text-sm tabular-nums">{item.quantity}</span>
            <Button
              variant="outline"
              size="icon-xs"
              onClick={inc}
              disabled={item.quantity >= item.book.stock}
            >
              <Plus />
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium tabular-nums">
              {formatNpr(item.book.price * item.quantity)}
            </span>
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={() => removeFromCart(item.bookId)}
              className="text-muted-foreground hover:text-destructive"
            >
              <Trash2 />
            </Button>
          </div>
        </div>
      </div>
    </motion.div>
  )
}
