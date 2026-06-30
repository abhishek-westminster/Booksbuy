"use client"
import { useQuery } from "@tanstack/react-query"

type AdminStats = {
  totalBooks: number
  totalOrders: number
  pendingOrders: number
  totalRevenue: number
  recentOrders: Array<{
    id: string
    customerName: string
    phone: string
    status: string
    total: number
    createdAt: string
    items: Array<{ id: string; title: string; quantity: number; price: number }>
  }>
  lowStockBooks: Array<{
    id: string
    title: string
    stock: number
    price: number
  }>
}

export function useAdminStats() {
  return useQuery<AdminStats>({
    queryKey: ["admin", "stats"],
    queryFn: async () => {
      const res = await fetch("/api/admin/stats")
      if (!res.ok) throw new Error("Failed to load stats")
      return res.json()
    },
  })
}
