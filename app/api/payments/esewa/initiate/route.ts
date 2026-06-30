import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { buildEsewaPaymentUrl } from "@/lib/payments/esewa"

export async function POST(request: NextRequest) {
  const { orderId } = await request.json()
  const order = await prisma.order.findUnique({ where: { id: orderId } })
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 })

  try {
    const base = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
    const payment_url = buildEsewaPaymentUrl({
      amount: order.total,
      orderId: order.id,
      successUrl: `${base}/api/payments/esewa/callback?order_id=${order.id}&status=success`,
      failureUrl: `${base}/api/payments/esewa/callback?order_id=${order.id}&status=failure`,
    })

    return NextResponse.json({ payment_url })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Payment initiation failed"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
