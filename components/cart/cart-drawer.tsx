"use client"

import Link from "next/link"
import { AnimatePresence } from "motion/react"
import { ShoppingBag } from "lucide-react"
import { useUiStore } from "@/stores/use-ui-store"
import { useCartStore } from "@/stores/use-cart-store"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet"
import { Separator } from "@/components/ui/separator"
import { CartRow } from "@/components/cart/cart-row"
import { CartSummary } from "@/components/cart/cart-summary"

export function CartDrawer() {
  const cartOpen = useUiStore((s) => s.cartOpen)
  const setCartOpen = useUiStore((s) => s.setCartOpen)
  const items = useCartStore((s) => s.items)

  const count = items.reduce((sum, item) => sum + item.quantity, 0)
  const subtotal = items.reduce((sum, item) => sum + item.book.price * item.quantity, 0)
  const isEmpty = items.length === 0

  return (
    <Sheet open={cartOpen} onOpenChange={setCartOpen}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 sm:max-w-md">
        <SheetHeader className="border-b border-border">
          <SheetTitle className="flex items-center justify-between">
            <span>Your Cart</span>
            <span className="text-sm font-normal text-muted-foreground">
              {count} {count === 1 ? "item" : "items"}
            </span>
          </SheetTitle>
          <SheetDescription className="sr-only">
            Review the books in your cart and proceed to checkout.
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-4">
          {isEmpty ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 py-16 text-center">
              <div className="flex size-12 items-center justify-center rounded-full bg-muted">
                <ShoppingBag className="size-6 text-muted-foreground" />
              </div>
              <div>
                <p className="font-medium">Your cart is empty</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Find affordable books for Class 11 &amp; 12.
                </p>
              </div>
              <Button nativeButton={false} render={<Link href="/books" onClick={() => setCartOpen(false)} />}>
                Browse Books
              </Button>
            </div>
          ) : (
            <AnimatePresence initial={false}>
              {items.map((item) => (
                <CartRow key={item.id} item={item} />
              ))}
            </AnimatePresence>
          )}
        </div>

        {!isEmpty && (
          <div className="border-t border-border p-4">
            <CartSummary subtotal={subtotal} />
            <Separator className="my-3" />
            <div className="flex flex-col gap-2">
              <Button nativeButton={false}
                size="lg"
                className="w-full"
                render={<Link href="/checkout" onClick={() => setCartOpen(false)} />}
              >
                Checkout
              </Button>
              <Button nativeButton={false}
                variant="ghost"
                className="w-full"
                render={<Link href="/books" onClick={() => setCartOpen(false)} />}
              >
                Continue Shopping
              </Button>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}
