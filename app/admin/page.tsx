"use client"

import Link from "next/link"
import { Loader2, BookOpen, ShoppingCart, Clock, Wallet, ArrowRight } from "lucide-react"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { useAdminStats } from "@/hooks/use-admin-stats"
import { formatNpr } from "@/lib/format"
import {
  STATUS_COLORS,
} from "@/lib/constants/taxonomy"
import { cn } from "@/lib/utils"

export default function AdminDashboardPage() {
  const { data, isLoading } = useAdminStats()

  const stats = [
    {
      label: "Total Books",
      value: data?.totalBooks ?? 0,
      icon: BookOpen,
      href: "/admin/books",
    },
    {
      label: "Total Orders",
      value: data?.totalOrders ?? 0,
      icon: ShoppingCart,
      href: "/admin/orders",
    },
    {
      label: "Pending Orders",
      value: data?.pendingOrders ?? 0,
      icon: Clock,
      href: "/admin/orders",
    },
    {
      label: "Total Revenue",
      value: formatNpr(data?.totalRevenue ?? 0),
      icon: Wallet,
      href: "/admin/orders",
    },
  ]

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <p className="mt-1 text-sm text-muted-foreground">Store overview at a glance</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => {
          const Icon = s.icon
          return (
            <Card key={s.label}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardDescription>{s.label}</CardDescription>
                  <span className="flex size-7 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                    <Icon className="size-4" />
                  </span>
                </div>
                <CardTitle className="text-2xl">
                  {isLoading ? (
                    <Loader2 className="size-5 animate-spin text-muted-foreground" />
                  ) : (
                    s.value
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Button nativeButton={false}
                  variant="ghost"
                  size="sm"
                  className="-ml-2 text-muted-foreground"
                  render={<Link href={s.href} />}
                >
                  View
                  <ArrowRight />
                </Button>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Recent orders</CardTitle>
            <CardDescription>Latest 5 orders</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {isLoading ? (
              <div className="py-6 text-center text-muted-foreground">
                <Loader2 className="mx-auto size-5 animate-spin" />
              </div>
            ) : data?.recentOrders?.length ? (
              data.recentOrders.map((order) => (
                <Link
                  key={order.id}
                  href={`/admin/orders/${order.id}`}
                  className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm transition-colors hover:bg-muted"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">{order.customerName}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {order.items.length} item(s) · {formatNpr(order.total)}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "rounded-full border px-2 py-0.5 text-xs font-medium",
                      STATUS_COLORS[order.status] ??
                        "bg-muted text-muted-foreground border-border"
                    )}
                  >
                    {order.status}
                  </span>
                </Link>
              ))
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No orders yet.
              </p>
            )}
            <Button nativeButton={false}
              variant="outline"
              size="sm"
              className="mt-1 w-fit"
              render={<Link href="/admin/orders" />}
            >
              All orders
              <ArrowRight />
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Low stock</CardTitle>
            <CardDescription>Books with 2 or fewer in stock</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {isLoading ? (
              <div className="py-6 text-center text-muted-foreground">
                <Loader2 className="mx-auto size-5 animate-spin" />
              </div>
            ) : data?.lowStockBooks?.length ? (
              data.lowStockBooks.map((book) => (
                <div
                  key={book.id}
                  className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">{book.title}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {formatNpr(book.price)}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "rounded-full border px-2 py-0.5 text-xs font-medium",
                      book.stock === 0
                        ? "bg-rose-50 text-rose-700 border-rose-200"
                        : "bg-amber-50 text-amber-700 border-amber-200"
                    )}
                  >
                    {book.stock} left
                  </span>
                </div>
              ))
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Everything is well stocked.
              </p>
            )}
            <Button nativeButton={false}
              variant="outline"
              size="sm"
              className="mt-1 w-fit"
              render={<Link href="/admin/books" />}
            >
              Manage books
              <ArrowRight />
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
