import { create } from "zustand"
import { persist } from "zustand/middleware"

export type CartItem = {
  id: string
  bookId: string
  quantity: number
  book: {
    id: string
    title: string
    price: number
    originalPrice: number
    stock: number
    frontCoverImage: string | null
    backCoverImage: string | null
    classGrade: string
    stream: string
    subject: string
  }
}

type CartState = {
  items: CartItem[]
  addToCart: (book: CartItem["book"], quantity?: number) => void
  removeFromCart: (bookId: string) => void
  updateQuantity: (bookId: string, quantity: number) => void
  clearCart: () => void
  getTotalItems: () => number
  getSubtotal: () => number
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],

      addToCart: (book, quantity = 1) => {
        set((state) => {
          const existing = state.items.find((item) => item.bookId === book.id)
          if (existing) {
            return {
              items: state.items.map((item) =>
                item.bookId === book.id
                  ? { ...item, quantity: Math.min(item.quantity + quantity, book.stock) }
                  : item
              ),
            }
          }
          return {
            items: [
              ...state.items,
              {
                id: `${book.id}-${Date.now()}`,
                bookId: book.id,
                quantity: Math.min(quantity, book.stock),
                book,
              },
            ],
          }
        })
      },

      removeFromCart: (bookId) => {
        set((state) => ({
          items: state.items.filter((item) => item.bookId !== bookId),
        }))
      },

      updateQuantity: (bookId, quantity) => {
        if (quantity <= 0) {
          get().removeFromCart(bookId)
          return
        }
        set((state) => ({
          items: state.items.map((item) =>
            item.bookId === bookId
              ? { ...item, quantity: Math.min(quantity, item.book.stock) }
              : item
          ),
        }))
      },

      clearCart: () => set({ items: [] }),

      getTotalItems: () => {
        return get().items.reduce((sum, item) => sum + item.quantity, 0)
      },

      getSubtotal: () => {
        return get().items.reduce(
          (sum, item) => sum + item.book.price * item.quantity,
          0
        )
      },
    }),
    {
      name: "booksbuy-cart",
    }
  )
)
