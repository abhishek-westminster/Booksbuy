"use client"

import { formatNpr } from "@/lib/format"
import {
  DELIVERY_FEE,
  FREE_DELIVERY_THRESHOLD,
  calculateDeliveryFee,
} from "@/lib/constants/delivery"
import { Separator } from "@/components/ui/separator"

export function CartSummary({ subtotal }: { subtotal: number }) {
  const deliveryFee = calculateDeliveryFee("KATHMANDU_VALLEY", subtotal)
  const total = subtotal + deliveryFee
  const remaining = Math.max(0, FREE_DELIVERY_THRESHOLD - subtotal)

  return (
    <div className="space-y-2 text-sm">
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground">Subtotal</span>
        <span className="font-medium tabular-nums">{formatNpr(subtotal)}</span>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground">Delivery</span>
        <span className="font-medium tabular-nums">
          {deliveryFee === 0 ? "Free" : formatNpr(deliveryFee)}
        </span>
      </div>
      {subtotal > 0 && remaining > 0 && (
        <p className="text-xs text-muted-foreground">
          Add {formatNpr(remaining)} more for free delivery.
        </p>
      )}
      <Separator />
      <div className="flex items-center justify-between">
        <span className="font-medium">Total</span>
        <span className="text-base font-semibold tabular-nums">{formatNpr(total)}</span>
      </div>
      <p className="text-xs text-muted-foreground">
        Standard valley delivery {formatNpr(DELIVERY_FEE)}. Free over {formatNpr(FREE_DELIVERY_THRESHOLD)}.
      </p>
    </div>
  )
}
