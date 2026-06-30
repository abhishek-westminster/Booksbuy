import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getOrCreateCartId, getCartId } from "@/lib/cart-token"

export async function GET() {
  const cartId = await getCartId()
  if (!cartId) return NextResponse.json({ id: null, items: [] })

  const cart = await prisma.cart.findUnique({
    where: { id: cartId },
    include: {
      items: {
        include: { book: true },
        orderBy: { createdAt: "asc" },
      },
    },
  })

  if (!cart) return NextResponse.json({ id: null, items: [] })
  return NextResponse.json(cart)
}

export async function POST() {
  const cartId = await getOrCreateCartId()
  let cart = await prisma.cart.findUnique({
    where: { id: cartId },
    include: { items: { include: { book: true } } },
  })
  if (!cart) {
    cart = await prisma.cart.create({
      data: { id: cartId },
      include: { items: { include: { book: true } } },
    })
  }
  return NextResponse.json(cart)
}
