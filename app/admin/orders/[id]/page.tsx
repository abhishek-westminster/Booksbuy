"use client"

import { use, useState } from "react"
import Link from "next/link"
import { ArrowLeft, Loader2, Ban, CheckCircle2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useAdminOrder, useUpdateOrderStatus } from "@/hooks/use-admin-orders"
import { formatNpr } from "@/lib/format"
import { STATUS_COLORS, PAYMENT_STATUS_COLORS } from "@/lib/constants/taxonomy"
import { cn } from "@/lib/utils"

const STATUS_OPTIONS = [
  { value: "PENDING", label: "Pending" },
  { value: "CONFIRMED", label: "Confirmed" },
  { value: "OUT_FOR_DELIVERY", label: "Out for Delivery" },
  { value: "DELIVERED", label: "Delivered" },
]

const PAYMENT_LABELS: Record<string, string> = {
  ESEWA: "eSewa",
  KHALTI: "Khalti",
  BANK_TRANSFER: "Bank Transfer",
  COD: "Cash on Delivery",
}

const DELIVERY_LABELS: Record<string, string> = {
  KATHMANDU_VALLEY: "Kathmandu Valley Delivery",
  PICKUP_LATER: "Pickup Later",
}

const STATUS_ITEMS = Object.fromEntries(
  STATUS_OPTIONS.map((s) => [s.value, s.label])
)

type OrderItem = {
  id: string
  title: string
  price: number
  quantity: number
}
type Order = {
  id: string
  customerName: string
  phone: string
  address: string
  cityArea: string
  deliveryOption: string
  paymentOption: string
  paymentStatus: string
  status: string
  subtotal: number
  deliveryFee: number
  total: number
  estimatedDelivery: string | null
  transactionRef: string | null
  createdAt: string
  items: OrderItem[]
}

export default function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = use(params)
  const { data: order, isLoading } = useAdminOrder(id)
  const updateStatus = useUpdateOrderStatus()
  const [cancelOpen, setCancelOpen] = useState(false)

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-96 w-full" />
      </div>
    )
  }

  if (!order) {
    return (
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold tracking-tight">
          Order not found
        </h1>
        <p className="text-sm text-muted-foreground">
          This order may have been removed.
        </p>
        <Button nativeButton={false}
          variant="outline"
          size="sm"
          className="w-fit"
          render={<Link href="/admin/orders" />}
        >
          <ArrowLeft />
          Back to orders
        </Button>
      </div>
    )
  }

  const o = order as Order
  const isCancelled = o.status === "CANCELLED"
  const canMarkPaid =
    o.paymentOption === "BANK_TRANSFER" && o.paymentStatus === "UNPAID"

  function handleStatusChange(status: string) {
    updateStatus.mutate({ id, data: { status } })
  }

  function handleMarkPaid() {
    updateStatus.mutate({ id, data: { paymentStatus: "PAID" } })
  }

  function handleCancel() {
    updateStatus.mutate(
      { id, data: { status: "CANCELLED" } },
      { onSuccess: () => setCancelOpen(false) }
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <Button nativeButton={false}
            variant="ghost"
            size="sm"
            className="-ml-2 w-fit text-muted-foreground"
            render={<Link href="/admin/orders" />}
          >
            <ArrowLeft />
            Orders
          </Button>
          <h1 className="text-2xl font-bold tracking-tight">
            Order #{o.id.slice(-8)}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant="outline"
            className={cn(STATUS_COLORS[o.status])}
          >
            {o.status}
          </Badge>
          <Badge
            variant="outline"
            className={cn(PAYMENT_STATUS_COLORS[o.paymentStatus])}
          >
            {o.paymentStatus}
          </Badge>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <section className="rounded-xl border border-border bg-card">
            <div className="border-b border-border px-4 py-3">
              <h2 className="font-semibold">Items</h2>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Book</TableHead>
                  <TableHead className="text-right">Qty</TableHead>
                  <TableHead className="text-right">Price</TableHead>
                  <TableHead className="text-right">Line total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {o.items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">
                      {item.title}
                    </TableCell>
                    <TableCell className="text-right">
                      {item.quantity}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatNpr(item.price)}
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {formatNpr(item.price * item.quantity)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <div className="space-y-2 px-4 py-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subtotal</span>
                <span>{formatNpr(o.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Delivery</span>
                <span>
                  {o.deliveryFee === 0 ? "Free" : formatNpr(o.deliveryFee)}
                </span>
              </div>
              <Separator />
              <div className="flex justify-between font-semibold">
                <span>Total</span>
                <span>{formatNpr(o.total)}</span>
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-border bg-card p-4">
            <h2 className="font-semibold">Update status</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Advance the order through fulfilment stages.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              {isCancelled ? (
                <p className="text-sm text-rose-600">
                  This order has been cancelled and stock restored.
                </p>
              ) : (
                <>
                  <Select
                    value={o.status}
                    onValueChange={(v) => {
                      if (v) handleStatusChange(String(v))
                    }}
                    items={STATUS_ITEMS}
                    disabled={updateStatus.isPending}
                  >
                    <SelectTrigger className="w-56">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STATUS_OPTIONS.map((s) => (
                        <SelectItem key={s.value} value={s.value}>
                          {s.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {canMarkPaid && (
                    <Button
                      variant="outline"
                      onClick={handleMarkPaid}
                      disabled={updateStatus.isPending}
                    >
                      <CheckCircle2 />
                      Mark as Paid
                    </Button>
                  )}
                  <Button
                    variant="destructive"
                    onClick={() => setCancelOpen(true)}
                    disabled={updateStatus.isPending}
                  >
                    <Ban />
                    Cancel order
                  </Button>
                  {updateStatus.isPending && (
                    <Loader2 className="size-4 animate-spin text-muted-foreground" />
                  )}
                </>
              )}
            </div>
          </section>
        </div>

        <div className="flex flex-col gap-6">
          <section className="rounded-xl border border-border bg-card p-4">
            <h2 className="font-semibold">Customer</h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Name</dt>
                <dd className="text-right font-medium">{o.customerName}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Phone</dt>
                <dd className="text-right font-medium">{o.phone}</dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="text-muted-foreground">Address</dt>
                <dd className="font-medium">{o.address}</dd>
                <dd className="text-muted-foreground">{o.cityArea}</dd>
              </div>
            </dl>
          </section>

          <section className="rounded-xl border border-border bg-card p-4">
            <h2 className="font-semibold">Delivery &amp; Payment</h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Delivery</dt>
                <dd className="text-right font-medium">
                  {DELIVERY_LABELS[o.deliveryOption] ?? o.deliveryOption}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Payment</dt>
                <dd className="text-right font-medium">
                  {PAYMENT_LABELS[o.paymentOption] ?? o.paymentOption}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-muted-foreground">Payment status</dt>
                <dd>
                  <Badge
                    variant="outline"
                    className={cn(PAYMENT_STATUS_COLORS[o.paymentStatus])}
                  >
                    {o.paymentStatus}
                  </Badge>
                </dd>
              </div>
              {o.transactionRef && (
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Txn ref</dt>
                  <dd className="text-right font-mono text-xs">
                    {o.transactionRef}
                  </dd>
                </div>
              )}
            </dl>
          </section>

          <section className="rounded-xl border border-border bg-card p-4">
            <h2 className="font-semibold">Timeline</h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Placed</dt>
                <dd className="text-right">
                  {new Date(o.createdAt).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </dd>
              </div>
              {o.estimatedDelivery && (
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Est. delivery</dt>
                  <dd className="text-right font-medium">
                    {new Date(o.estimatedDelivery).toLocaleDateString("en-US", {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                    })}
                  </dd>
                </div>
              )}
            </dl>
          </section>
        </div>
      </div>

      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel order?</DialogTitle>
            <DialogDescription>
              This will cancel the order and restore stock for all{" "}
              {o.items.length} item(s). This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setCancelOpen(false)}
              disabled={updateStatus.isPending}
            >
              Keep order
            </Button>
            <Button
              variant="destructive"
              onClick={handleCancel}
              disabled={updateStatus.isPending}
            >
              {updateStatus.isPending && (
                <Loader2 className="animate-spin" />
              )}
              Cancel order
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
