import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { initiateKhaltiPayment } from "@/lib/payments/khalti"

export async function POST(request: NextRequest) {
  const { orderId } = await request.json()
  const order = await prisma.order.findUnique({ where: { id: orderId } })
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 })

  try {
    const result = await initiateKhaltiPayment({
      amount: order.total,
      orderId: order.id,
      orderName: `BooksBuy Order #${order.id.slice(0, 8)}`,
      customerName: order.customerName,
      customerPhone: order.phone,
      returnUrl: `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/api/payments/khalti/callback?order_id=${order.id}`,
    })

    await prisma.order.update({
      where: { id: orderId },
      data: { transactionRef: result.pidx },
    })

    return NextResponse.json({ payment_url: result.payment_url, pidx: result.pidx })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Payment initiation failed"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
