"use client"

import { use } from "react"
import { motion } from "motion/react"
import { CheckCircle2, Package, Truck, Home, Clock } from "lucide-react"
import { Skeleton } from "@/components/ui/skeleton"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { useOrder, useCreateReview } from "@/hooks/use-orders"
import { StarRatingInput } from "@/components/reviews/star-rating-input"
import { formatNpr } from "@/lib/format"
import { STATUS_COLORS, PAYMENT_STATUS_COLORS } from "@/lib/constants/taxonomy"
import { cn } from "@/lib/utils"
import { useState } from "react"

const STATUS_STEPS = [
  { key: "PENDING", label: "Order Placed", icon: Clock },
  { key: "CONFIRMED", label: "Confirmed", icon: Package },
  { key: "OUT_FOR_DELIVERY", label: "Out for Delivery", icon: Truck },
  { key: "DELIVERED", label: "Delivered", icon: Home },
]

export default function OrderTrackingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const { data: order, isLoading } = useOrder(id)

  if (isLoading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 md:px-6">
        <Skeleton className="h-96 w-full" />
      </div>
    )
  }

  if (!order) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 md:px-6 text-center">
        <h1 className="text-2xl font-bold">Order not found</h1>
        <p className="mt-2 text-muted-foreground">Check your order ID and try again.</p>
      </div>
    )
  }

  const currentStepIndex = STATUS_STEPS.findIndex((s) => s.key === order.status)
  const isCancelled = order.status === "CANCELLED"
  const isDelivered = order.status === "DELIVERED"

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 md:px-6 md:py-12">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="flex flex-col items-center text-center"
      >
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
        >
          <CheckCircle2 className="h-16 w-16 text-primary" />
        </motion.div>
        <h1 className="mt-4 text-2xl font-bold tracking-tight">Order Placed!</h1>
        <p className="mt-1 text-sm text-muted-foreground">Order ID: {order.id}</p>
        {order.estimatedDelivery && (
          <p className="mt-1 text-sm text-muted-foreground">
            Estimated delivery: {new Date(order.estimatedDelivery).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}
          </p>
        )}
      </motion.div>

      <div className="mt-8 rounded-xl border border-border bg-card p-6 shadow-card">
        <h2 className="text-lg font-semibold">Order Status</h2>
        {isCancelled ? (
          <div className="mt-4 flex items-center gap-2 text-rose-600">
            <Badge variant="outline" className={cn("border-rose-200 bg-rose-50 text-rose-700")}>Cancelled</Badge>
          </div>
        ) : (
          <div className="mt-6 space-y-1">
            {STATUS_STEPS.map((step, index) => {
              const isComplete = index <= currentStepIndex
              const isCurrent = index === currentStepIndex
              return (
                <div key={step.key} className="flex items-center gap-4">
                  <div className="flex flex-col items-center">
                    <div
                      className={cn(
                        "flex h-10 w-10 items-center justify-center rounded-full border-2 transition-colors",
                        isComplete ? "border-primary bg-primary text-primary-foreground" : "border-border bg-muted"
                      )}
                    >
                      <step.icon className="h-5 w-5" />
                    </div>
                    {index < STATUS_STEPS.length - 1 && (
                      <div className={cn("h-8 w-0.5", isComplete && index < currentStepIndex ? "bg-primary" : "bg-border")} />
                    )}
                  </div>
                  <div>
                    <p className={cn("font-medium", isComplete ? "text-foreground" : "text-muted-foreground")}>
                      {step.label}
                    </p>
                    {isCurrent && <p className="text-sm text-primary">In progress</p>}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <div className="mt-6 rounded-xl border border-border bg-card p-6 shadow-card">
        <h2 className="text-lg font-semibold">Order Details</h2>
        <div className="mt-4 space-y-3">
          {order.items.map((item: { id: string; title: string; price: number; quantity: number }) => (
            <div key={item.id} className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">{item.title}</p>
                <p className="text-xs text-muted-foreground">Qty: {item.quantity}</p>
              </div>
              <p className="text-sm font-medium">{formatNpr(item.price * item.quantity)}</p>
            </div>
          ))}
        </div>
        <Separator className="my-4" />
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Subtotal</span>
            <span>{formatNpr(order.subtotal)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Delivery</span>
            <span>{order.deliveryFee === 0 ? "Free" : formatNpr(order.deliveryFee)}</span>
          </div>
          <div className="flex justify-between font-semibold">
            <span>Total</span>
            <span>{formatNpr(order.total)}</span>
          </div>
        </div>
      </div>

      <div className="mt-6 rounded-xl border border-border bg-card p-6 shadow-card">
        <h2 className="text-lg font-semibold">Delivery Info</h2>
        <div className="mt-3 space-y-1 text-sm">
          <p><span className="text-muted-foreground">Name:</span> {order.customerName}</p>
          <p><span className="text-muted-foreground">Phone:</span> {order.phone}</p>
          <p><span className="text-muted-foreground">Address:</span> {order.address}, {order.cityArea}</p>
          <p><span className="text-muted-foreground">Payment:</span> {order.paymentOption} · 
            <Badge variant="outline" className={cn("ml-1", PAYMENT_STATUS_COLORS[order.paymentStatus])}>
              {order.paymentStatus}
            </Badge>
          </p>
        </div>
      </div>

      {isDelivered && <ReviewSection order={order} />}

      <div className="mt-6 text-center">
        <a href="/track-order" className="text-sm text-primary hover:underline">Track another order</a>
      </div>
    </div>
  )
}

function ReviewSection({ order }: { order: { id: string; items: { id: string; bookId: string; title: string }[]; reviews: { bookId: string }[] } }) {
  const createReview = useCreateReview(order.id)
  const [ratings, setRatings] = useState<Record<string, number>>({})
  const [texts, setTexts] = useState<Record<string, string>>({})

  const reviewedBookIds = new Set(order.reviews.map((r) => r.bookId))
  const unreviewedItems = order.items.filter((item) => !reviewedBookIds.has(item.bookId))

  if (unreviewedItems.length === 0) {
    return (
      <div className="mt-6 rounded-xl border border-border bg-card p-6 shadow-card">
        <h2 className="text-lg font-semibold">Reviews</h2>
        <p className="mt-2 text-sm text-muted-foreground">Thank you for reviewing all your books!</p>
      </div>
    )
  }

  return (
    <div className="mt-6 rounded-xl border border-border bg-card p-6 shadow-card">
      <h2 className="text-lg font-semibold">Rate Your Books</h2>
      <p className="mt-1 text-sm text-muted-foreground">Share your experience with other students.</p>
      <div className="mt-4 space-y-4">
        {unreviewedItems.map((item) => (
          <div key={item.id} className="rounded-lg border border-border p-4">
            <p className="font-medium text-sm">{item.title}</p>
            <div className="mt-2">
              <StarRatingInput
                value={ratings[item.bookId] || 0}
                onChange={(val) => setRatings((prev) => ({ ...prev, [item.bookId]: val }))}
              />
            </div>
            <textarea
              placeholder="Write a review (optional)..."
              rows={2}
              value={texts[item.bookId] || ""}
              onChange={(e) => setTexts((prev) => ({ ...prev, [item.bookId]: e.target.value }))}
              className="mt-2 flex w-full rounded-lg border border-input bg-background px-3 py-2 text-sm shadow-xs"
            />
            <button
              onClick={() => {
                if (ratings[item.bookId]) {
                  createReview.mutate({
                    bookId: item.bookId,
                    rating: ratings[item.bookId],
                    text: texts[item.bookId] || undefined,
                  })
                }
              }}
              disabled={!ratings[item.bookId] || createReview.isPending}
              className="mt-2 inline-flex h-8 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50"
            >
              Submit Review
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
