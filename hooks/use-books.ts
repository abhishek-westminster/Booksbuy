"use client"

import { useQuery } from "@tanstack/react-query"

export const bookKeys = {
  list: (filters: Record<string, string | undefined>) => ["books", "list", filters] as const,
  detail: (id: string) => ["books", "detail", id] as const,
  reviews: (bookId: string) => ["books", "reviews", bookId] as const,
}

type BookFilters = {
  classGrade?: string
  stream?: string
  subject?: string
  bookType?: string
  search?: string
  page?: number
}

export function useBooks(filters: BookFilters) {
  return useQuery({
    queryKey: bookKeys.list(filters as Record<string, string | undefined>),
    queryFn: async () => {
      const params = new URLSearchParams()
      Object.entries(filters).forEach(([key, value]) => {
        if (value) params.set(key, String(value))
      })
      const res = await fetch(`/api/books?${params.toString()}`)
      return res.json()
    },
  })
}

export function useBook(id: string) {
  return useQuery({
    queryKey: bookKeys.detail(id),
    queryFn: async () => {
      const res = await fetch(`/api/books/${id}`)
      if (!res.ok) throw new Error("Book not found")
      return res.json()
    },
    enabled: !!id,
  })
}

export function useBookReviews(bookId: string) {
  return useQuery({
    queryKey: bookKeys.reviews(bookId),
    queryFn: async () => {
      const res = await fetch(`/api/books/${bookId}/reviews`)
      return res.json()
    },
    enabled: !!bookId,
  })
}

export function useBooksByIds(ids: string[]) {
  return useQuery({
    queryKey: ["books", "byIds", ids] as const,
    queryFn: async () => {
      const results = await Promise.all(
        ids.map(async (id) => {
          const res = await fetch(`/api/books/${id}`)
          if (!res.ok) return null
          return res.json()
        })
      )
      return results.filter((x): x is NonNullable<typeof x> => x !== null)
    },
    enabled: ids.length > 0,
  })
}
