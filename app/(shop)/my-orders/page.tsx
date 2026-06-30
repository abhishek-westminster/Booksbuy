"use client"

import { useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { useOrdersByPhone } from "@/hooks/use-orders"
import { formatNpr } from "@/lib/format"
import { STATUS_COLORS } from "@/lib/constants/taxonomy"
import { cn } from "@/lib/utils"

export default function MyOrdersPage() {
  const [phone, setPhone] = useState("")
  const [searched, setSearched] = useState(false)
  const { data: orders, isLoading } = useOrdersByPhone(phone)

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (phone.length >= 10) setSearched(true)
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-16 md:px-6">
      <h1 className="text-2xl font-bold tracking-tight">My Orders</h1>
      <p className="mt-2 text-sm text-muted-foreground">Enter your phone number to find your orders.</p>
      <form onSubmit={handleSearch} className="mt-6 flex gap-3">
        <div className="flex-1">
          <Input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="9801234567"
          />
        </div>
        <Button type="submit" disabled={phone.length < 10}>Search</Button>
      </form>

      {searched && isLoading && (
        <div className="mt-6 space-y-3">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-24 w-full" />)}
        </div>
      )}

      {searched && !isLoading && orders?.length === 0 && (
        <div className="mt-8 text-center text-muted-foreground">
          <p>No orders found for this phone number.</p>
        </div>
      )}

      {searched && !isLoading && orders?.length > 0 && (
        <div className="mt-6 space-y-3">
          {orders.map((order: { id: string; status: string; total: number; createdAt: string; items: { title: string }[] }) => (
            <Link
              key={order.id}
              href={`/orders/${order.id}`}
              className="block rounded-xl border border-border bg-card p-4 shadow-card transition-shadow hover:shadow-lift"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Order #{order.id.slice(0, 8)}</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(order.createdAt).toLocaleDateString()} · {order.items.length} item(s)
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-medium">{formatNpr(order.total)}</p>
                  <Badge variant="outline" className={cn("mt-1", STATUS_COLORS[order.status])}>
                    {order.status.replace(/_/g, " ")}
                  </Badge>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
