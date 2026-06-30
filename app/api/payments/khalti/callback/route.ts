import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { verifyKhaltiPayment } from "@/lib/payments/khalti"

export async function GET(request: NextRequest) {
  const orderId = request.nextUrl.searchParams.get("order_id")
  const pidx = request.nextUrl.searchParams.get("pidx")

  if (!orderId || !pidx) {
    return NextResponse.redirect(new URL("/track-order", request.url))
  }

  try {
    const result = await verifyKhaltiPayment(pidx)
    if (result.status === "Completed") {
      await prisma.order.update({
        where: { id: orderId },
        data: { paymentStatus: "PAID", status: "CONFIRMED", transactionRef: pidx },
      })
    }
    return NextResponse.redirect(new URL(`/orders/${orderId}`, request.url))
  } catch {
    return NextResponse.redirect(new URL(`/orders/${orderId}`, request.url))
  }
}
