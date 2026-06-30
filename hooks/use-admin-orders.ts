"use client"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

export function useAdminOrders(status?: string) {
  return useQuery({
    queryKey: ["admin", "orders", status],
    queryFn: async () => {
      const params = status ? `?status=${status}` : ""
      const res = await fetch(`/api/admin/orders${params}`)
      if (!res.ok) throw new Error("Failed to load orders")
      return res.json()
    },
  })
}

export function useAdminOrder(id: string) {
  return useQuery({
    queryKey: ["admin", "orders", id],
    queryFn: async () => {
      const res = await fetch(`/api/admin/orders/${id}`)
      if (!res.ok) return null
      return res.json()
    },
    enabled: !!id,
  })
}

export function useUpdateOrderStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      id,
      data,
    }: {
      id: string
      data: { status?: string; paymentStatus?: string }
    }) => {
      const res = await fetch(`/api/admin/orders/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      })
      if (!res.ok) throw new Error("Failed to update order")
      return res.json()
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "orders"] })
      qc.invalidateQueries({ queryKey: ["admin", "stats"] })
      toast.success("Order updated")
    },
    onError: (error: Error) => toast.error(error.message),
  })
}
