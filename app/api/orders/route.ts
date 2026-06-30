import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getCartId } from "@/lib/cart-token"
import { calculateDeliveryFee, calculateEstimatedDelivery } from "@/lib/constants/delivery"
import { orderSchema } from "@/lib/validations/order"

export async function POST(request: NextRequest) {
  const body = await request.json()
  const parsed = orderSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid input" },
      { status: 400 }
    )
  }

  const cartId = await getCartId()
  if (!cartId) {
    return NextResponse.json({ error: "Cart is empty" }, { status: 400 })
  }

  const cart = await prisma.cart.findUnique({
    where: { id: cartId },
    include: { items: { include: { book: true } } },
  })

  if (!cart || cart.items.length === 0) {
    return NextResponse.json({ error: "Cart is empty" }, { status: 400 })
  }

  const subtotal = cart.items.reduce(
    (sum, item) => sum + item.book.price * item.quantity,
    0
  )
  const deliveryFee = calculateDeliveryFee(parsed.data.deliveryOption, subtotal)
  const total = subtotal + deliveryFee
  const estimatedDelivery = calculateEstimatedDelivery(new Date())

  try {
    const order = await prisma.$transaction(async (tx) => {
      for (const item of cart.items) {
        const updated = await tx.book.updateMany({
          where: { id: item.bookId, stock: { gte: item.quantity } },
          data: { stock: { decrement: item.quantity } },
        })
        if (updated.count === 0) {
          throw new Error(`Just sold out: ${item.book.title}`)
        }
      }

      const created = await tx.order.create({
        data: {
          customerName: parsed.data.customerName,
          phone: parsed.data.phone,
          address: parsed.data.address,
          cityArea: parsed.data.cityArea,
          deliveryOption: parsed.data.deliveryOption,
          paymentOption: parsed.data.paymentOption,
          paymentStatus: "UNPAID",
          status: "PENDING",
          subtotal,
          deliveryFee,
          total,
          estimatedDelivery,
          items: {
            create: cart.items.map((item) => ({
              bookId: item.bookId,
              title: item.book.title,
              price: item.book.price,
              quantity: item.quantity,
            })),
          },
        },
        include: { items: true },
      })

      await tx.cartItem.deleteMany({ where: { cartId } })

      return created
    })

    return NextResponse.json(order)
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create order"
    return NextResponse.json({ error: message }, { status: 409 })
  }
}

export async function GET(request: NextRequest) {
  const phone = request.nextUrl.searchParams.get("phone")
  if (!phone) {
    return NextResponse.json({ error: "Phone number required" }, { status: 400 })
  }

  const orders = await prisma.order.findMany({
    where: { phone },
    include: { items: true },
    orderBy: { createdAt: "desc" },
  })

  return NextResponse.json(orders)
}
