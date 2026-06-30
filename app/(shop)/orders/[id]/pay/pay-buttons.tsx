"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"

async function initiatePayment(endpoint: string, orderId: string): Promise<{ payment_url?: string; error?: string }> {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ orderId }),
  })
  const data = await res.json()
  if (!res.ok) return { error: data.error || "Payment initiation failed" }
  return { payment_url: data.payment_url }
}

export function KhaltiPayButton({ orderId }: { orderId: string }) {
  const [loading, setLoading] = useState(false)

  async function handlePay() {
    setLoading(true)
    try {
      const { payment_url, error } = await initiatePayment("/api/payments/khalti/initiate", orderId)
      if (error) {
        toast.error(error)
        setLoading(false)
        return
      }
      if (payment_url) window.location.href = payment_url
    } catch {
      toast.error("Unable to start Khalti payment. Please try again.")
      setLoading(false)
    }
  }

  return (
    <Button size="lg" onClick={handlePay} disabled={loading}>
      {loading ? "Redirecting..." : "Pay with Khalti"}
    </Button>
  )
}

export function EsewaPayButton({ orderId }: { orderId: string }) {
  const [loading, setLoading] = useState(false)

  async function handlePay() {
    setLoading(true)
    try {
      const { payment_url, error } = await initiatePayment("/api/payments/esewa/initiate", orderId)
      if (error) {
        toast.error(error)
        setLoading(false)
        return
      }
      if (payment_url) window.location.href = payment_url
    } catch {
      toast.error("Unable to start eSewa payment. Please try again.")
      setLoading(false)
    }
  }

  return (
    <Button size="lg" onClick={handlePay} disabled={loading}>
      {loading ? "Redirecting..." : "Pay with eSewa"}
    </Button>
  )
}
