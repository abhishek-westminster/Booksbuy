import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { verifyEsewaPayment } from "@/lib/payments/esewa"

export async function GET(request: NextRequest) {
  const orderId = request.nextUrl.searchParams.get("order_id")
  const status = request.nextUrl.searchParams.get("status")
  const transactionCode = request.nextUrl.searchParams.get("transaction_code") || request.nextUrl.searchParams.get("oid") || ""

  if (!orderId) {
    return NextResponse.redirect(new URL("/track-order", request.url))
  }

  try {
    if (status !== "success") {
      return NextResponse.redirect(new URL(`/orders/${orderId}/pay?error=payment_failed`, request.url))
    }

    const order = await prisma.order.findUnique({ where: { id: orderId } })
    if (!order) {
      return NextResponse.redirect(new URL("/track-order", request.url))
    }

    const verified = await verifyEsewaPayment({
      productId: orderId,
      totalAmount: order.total,
      transactionCode,
    })

    if (verified) {
      await prisma.order.update({
        where: { id: orderId },
        data: { paymentStatus: "PAID", status: "CONFIRMED", transactionRef: transactionCode },
      })
    }

    return NextResponse.redirect(new URL(`/orders/${orderId}`, request.url))
  } catch {
    return NextResponse.redirect(new URL(`/orders/${orderId}`, request.url))
  }
}
