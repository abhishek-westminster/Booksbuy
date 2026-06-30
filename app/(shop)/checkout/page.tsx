"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { motion } from "motion/react"
import { Loader2, Wallet, Banknote, CreditCard, Truck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Separator } from "@/components/ui/separator"
import { useCartStore } from "@/stores/use-cart-store"
import { useCreateOrder } from "@/hooks/use-orders"
import { formatNpr } from "@/lib/format"
import { VALLEY_AREAS, calculateDeliveryFee } from "@/lib/constants/delivery"

const checkoutSchema = z.object({
  customerName: z.string().min(2, "Enter your full name"),
  phone: z.string().regex(/^9[6-8]\d{8}$/, "Enter a valid Nepal mobile number"),
  address: z.string().min(5, "Enter your full address"),
  cityArea: z.string().min(1, "Select your area"),
  deliveryOption: z.enum(["KATHMANDU_VALLEY", "PICKUP_LATER"]),
  paymentOption: z.enum(["ESEWA", "KHALTI", "BANK_TRANSFER", "COD"]),
})

type CheckoutForm = z.infer<typeof checkoutSchema>

export default function CheckoutPage() {
  const router = useRouter()
  const items = useCartStore((s) => s.items)
  const subtotal = items.reduce((sum, item) => sum + item.book.price * item.quantity, 0)
  const createOrder = useCreateOrder()
  const [deliveryOption, setDeliveryOption] = useState<string>("KATHMANDU_VALLEY")

  const { register, handleSubmit, watch, formState: { errors } } = useForm<CheckoutForm>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      deliveryOption: "KATHMANDU_VALLEY",
      paymentOption: "COD",
    },
  })

  const paymentOption = watch("paymentOption")
  const deliveryFee = calculateDeliveryFee(deliveryOption, subtotal)
  const total = subtotal + deliveryFee

  const onSubmit = (data: CheckoutForm) => {
    createOrder.mutate(data, {
      onSuccess: (order) => {
        useCartStore.getState().clearCart()
        if (data.paymentOption === "ESEWA" || data.paymentOption === "KHALTI") {
          router.push(`/orders/${order.id}/pay`)
        } else {
          router.push(`/orders/${order.id}`)
        }
      },
    })
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 md:px-6 text-center">
        <h1 className="text-2xl font-bold tracking-tight">Your cart is empty</h1>
        <p className="mt-2 text-muted-foreground">Add some books before checking out.</p>
        <Button nativeButton={false} className="mt-6" render={<Link href="/books" />}>Browse Books</Button>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 md:px-6 md:py-12">
      <h1 className="text-2xl font-bold tracking-tight">Checkout</h1>
      <div className="mt-8 grid gap-8 lg:grid-cols-3">
        <motion.form
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          onSubmit={handleSubmit(onSubmit)}
          className="space-y-6 lg:col-span-2"
        >
          <div className="rounded-xl border border-border bg-card p-6 shadow-card">
            <h2 className="text-lg font-semibold">Delivery Details</h2>
            <div className="mt-4 space-y-4">
              <div>
                <Label htmlFor="customerName">Full Name</Label>
                <Input id="customerName" {...register("customerName")} className="mt-1.5" />
                {errors.customerName && (
                  <p className="mt-1 text-sm text-destructive">{errors.customerName.message}</p>
                )}
              </div>
              <div>
                <Label htmlFor="phone">Phone Number</Label>
                <Input id="phone" placeholder="9801234567" {...register("phone")} className="mt-1.5" />
                {errors.phone && (
                  <p className="mt-1 text-sm text-destructive">{errors.phone.message}</p>
                )}
              </div>
              <div>
                <Label htmlFor="cityArea">City / Area</Label>
                <select
                  id="cityArea"
                  {...register("cityArea")}
                  className="mt-1.5 flex h-9 w-full rounded-lg border border-input bg-background px-3 text-sm shadow-xs"
                >
                  <option value="">Select area...</option>
                  {VALLEY_AREAS.map((area) => (
                    <option key={area} value={area}>{area}</option>
                  ))}
                </select>
                {errors.cityArea && (
                  <p className="mt-1 text-sm text-destructive">{errors.cityArea.message}</p>
                )}
              </div>
              <div>
                <Label htmlFor="address">Street Address</Label>
                <textarea
                  id="address"
                  rows={3}
                  {...register("address")}
                  className="mt-1.5 flex w-full rounded-lg border border-input bg-background px-3 py-2 text-sm shadow-xs"
                />
                {errors.address && (
                  <p className="mt-1 text-sm text-destructive">{errors.address.message}</p>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-6 shadow-card">
            <h2 className="text-lg font-semibold">Delivery Option</h2>
            <RadioGroup
              defaultValue="KATHMANDU_VALLEY"
              onValueChange={(v) => setDeliveryOption(v as string)}
              className="mt-4 space-y-3"
            >
              <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-4 has-[[data-state=checked]]:border-primary">
                <RadioGroupItem value="KATHMANDU_VALLEY" />
                <div>
                  <div className="flex items-center gap-2 font-medium">
                    <Truck className="h-4 w-4" /> Kathmandu Valley Delivery
                  </div>
                  <p className="text-sm text-muted-foreground">2-3 business days · Rs. 100 (free over Rs. 2000)</p>
                </div>
              </label>
              <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-4 has-[[data-state=checked]]:border-primary">
                <RadioGroupItem value="PICKUP_LATER" />
                <div>
                  <div className="font-medium">Pickup Later</div>
                  <p className="text-sm text-muted-foreground">Pick up from our store · Free</p>
                </div>
              </label>
            </RadioGroup>
            <input type="hidden" {...register("deliveryOption")} value={deliveryOption} />
          </div>

          <div className="rounded-xl border border-border bg-card p-6 shadow-card">
            <h2 className="text-lg font-semibold">Payment Method</h2>
            <RadioGroup
              defaultValue="COD"
              className="mt-4 space-y-3"
            >
              {[
                { value: "COD", label: "Cash on Delivery", icon: Banknote, desc: "Pay when you receive" },
                { value: "ESEWA", label: "eSewa", icon: Wallet, desc: "Pay via eSewa wallet" },
                { value: "KHALTI", label: "Khalti", icon: CreditCard, desc: "Pay via Khalti" },
                { value: "BANK_TRANSFER", label: "Bank Transfer", icon: Banknote, desc: "Transfer to our bank account" },
              ].map((opt) => (
                <label key={opt.value} className="flex cursor-pointer items-center gap-3 rounded-lg border border-border p-4 has-[[data-state=checked]]:border-primary">
                  <RadioGroupItem value={opt.value} {...register("paymentOption")} />
                  <opt.icon className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <div className="font-medium">{opt.label}</div>
                    <p className="text-sm text-muted-foreground">{opt.desc}</p>
                  </div>
                </label>
              ))}
            </RadioGroup>
          </div>

          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={createOrder.isPending}
          >
            {createOrder.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Place Order · {formatNpr(total)}
          </Button>
        </motion.form>

        <div className="lg:col-span-1">
          <div className="sticky top-20 rounded-xl border border-border bg-card p-6 shadow-card">
            <h2 className="text-lg font-semibold">Order Summary</h2>
            <div className="mt-4 space-y-3">
              {items.map((item) => (
                <div key={item.id} className="flex items-center gap-3">
                  {item.book.frontCoverImage && (
                    <img
                      src={item.book.frontCoverImage}
                      alt={item.book.title}
                      className="h-12 w-9 rounded object-cover"
                    />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium line-clamp-1">{item.book.title}</p>
                    <p className="text-xs text-muted-foreground">Qty: {item.quantity}</p>
                  </div>
                  <p className="text-sm font-medium">{formatNpr(item.book.price * item.quantity)}</p>
                </div>
              ))}
            </div>
            <Separator className="my-4" />
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subtotal</span>
                <span>{formatNpr(subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Delivery</span>
                <span>{deliveryFee === 0 ? "Free" : formatNpr(deliveryFee)}</span>
              </div>
              <Separator className="my-2" />
              <div className="flex justify-between font-semibold">
                <span>Total</span>
                <span>{formatNpr(total)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
