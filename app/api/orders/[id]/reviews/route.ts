import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { reviewSchema } from "@/lib/validations/order"

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const body = await request.json()
  const parsed = reviewSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid review" },
      { status: 400 }
    )
  }

  const order = await prisma.order.findUnique({
    where: { id },
    include: { items: true },
  })

  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 })
  }

  if (order.status !== "DELIVERED") {
    return NextResponse.json(
      { error: "You can only review after delivery" },
      { status: 400 }
    )
  }

  const bookInOrder = order.items.some((item) => item.bookId === parsed.data.bookId)
  if (!bookInOrder) {
    return NextResponse.json({ error: "Book not in this order" }, { status: 400 })
  }

  const existing = await prisma.review.findUnique({
    where: {
      orderId_bookId: { orderId: id, bookId: parsed.data.bookId },
    },
  })
  if (existing) {
    return NextResponse.json({ error: "Already reviewed" }, { status: 400 })
  }

  const review = await prisma.review.create({
    data: {
      bookId: parsed.data.bookId,
      orderId: id,
      customerName: order.customerName,
      rating: parsed.data.rating,
      text: parsed.data.text,
    },
  })

  await prisma.book.update({
    where: { id: parsed.data.bookId },
    data: {
      ratingSum: { increment: parsed.data.rating },
      ratingCount: { increment: 1 },
    },
  })

  return NextResponse.json(review)
}
