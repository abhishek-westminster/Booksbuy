"use client"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { bookKeys } from "@/hooks/use-books"

export function useCreateOrder() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (data: Record<string, string>) => {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || "Failed to create order")
      }
      return res.json()
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["cart"] })
      toast.success("Order placed successfully!")
    },
    onError: (error: Error) => toast.error(error.message),
  })
}

export function useOrder(id: string) {
  return useQuery({
    queryKey: ["orders", id],
    queryFn: async () => {
      const res = await fetch(`/api/orders/${id}`)
      if (!res.ok) throw new Error("Order not found")
      return res.json()
    },
    enabled: !!id,
  })
}

export function useOrdersByPhone(phone: string) {
  return useQuery({
    queryKey: ["orders", "by-phone", phone],
    queryFn: async () => {
      const res = await fetch(`/api/orders?phone=${encodeURIComponent(phone)}`)
      return res.json()
    },
    enabled: !!phone && phone.length >= 10,
  })
}

export function useCreateReview(orderId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      bookId,
      rating,
      text,
    }: {
      bookId: string
      rating: number
      text?: string
    }) => {
      const res = await fetch(`/api/orders/${orderId}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookId, rating, text }),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || "Failed to submit review")
      }
      return res.json()
    },
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ["orders", orderId] })
      qc.invalidateQueries({ queryKey: bookKeys.reviews(variables.bookId) })
      qc.invalidateQueries({ queryKey: bookKeys.detail(variables.bookId) })
      toast.success("Review submitted!")
    },
    onError: (error: Error) => toast.error(error.message),
  })
}
