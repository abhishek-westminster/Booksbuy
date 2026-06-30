"use client"

import { useCartStore, type CartItem } from "@/stores/use-cart-store"
import { useUiStore } from "@/stores/use-ui-store"
import { toast } from "sonner"

export function useCart() {
  const items = useCartStore((s) => s.items)
  return { data: { id: "local", items }, isLoading: false }
}

export function useAddToCart() {
  const addToCart = useCartStore((s) => s.addToCart)
  const openCart = useUiStore((s) => s.openCart)

  return {
    mutate: ({ bookId, book, quantity = 1 }: { bookId: string; book: CartItem["book"]; quantity?: number }) => {
      addToCart(book, quantity)
      openCart()
      toast.success("Added to cart")
    },
    mutateAsync: async ({ bookId, book, quantity = 1 }: { bookId: string; book: CartItem["book"]; quantity?: number }) => {
      addToCart(book, quantity)
      openCart()
      toast.success("Added to cart")
    },
    isPending: false,
  }
}

export function useUpdateQty() {
  const updateQuantity = useCartStore((s) => s.updateQuantity)

  return {
    mutate: ({ id, quantity }: { id: string; quantity: number }) => {
      const state = useCartStore.getState()
      const item = state.items.find((i) => i.id === id || i.bookId === id)
      if (item) {
        updateQuantity(item.bookId, quantity)
      }
    },
    isPending: false,
  }
}

export function useRemoveFromCart() {
  const removeFromCart = useCartStore((s) => s.removeFromCart)

  return {
    mutate: (id: string) => {
      const state = useCartStore.getState()
      const item = state.items.find((i) => i.id === id || i.bookId === id)
      if (item) {
        removeFromCart(item.bookId)
        toast.success("Removed from cart")
      }
    },
    isPending: false,
  }
}

export function useCartCount() {
  return useCartStore((s) => s.items.reduce((sum, item) => sum + item.quantity, 0))
}

export function useCartSubtotal() {
  return useCartStore((s) =>
    s.items.reduce((sum, item) => sum + item.book.price * item.quantity, 0)
  )
}

export function useClearCart() {
  const clearCart = useCartStore((s) => s.clearCart)
  return { mutate: clearCart, isPending: false }
}

export type { CartItem }
