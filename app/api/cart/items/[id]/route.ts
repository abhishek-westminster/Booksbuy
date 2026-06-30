import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getCartId } from "@/lib/cart-token"

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const { quantity } = await request.json()
  const cartId = await getCartId()
  if (!cartId) return NextResponse.json({ error: "No cart" }, { status: 404 })

  const item = await prisma.cartItem.findUnique({ where: { id }, include: { book: true } })
  if (!item || item.cartId !== cartId)
    return NextResponse.json({ error: "Not found" }, { status: 404 })

  if (quantity <= 0) {
    await prisma.cartItem.delete({ where: { id } })
  } else {
    await prisma.cartItem.update({
      where: { id },
      data: { quantity: Math.min(quantity, item.book.stock) },
    })
  }

  const cart = await prisma.cart.findUnique({
    where: { id: cartId },
    include: { items: { include: { book: true }, orderBy: { createdAt: "asc" } } },
  })
  return NextResponse.json(cart)
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const cartId = await getCartId()
  if (!cartId) return NextResponse.json({ error: "No cart" }, { status: 404 })

  const item = await prisma.cartItem.findUnique({ where: { id } })
  if (!item || item.cartId !== cartId)
    return NextResponse.json({ error: "Not found" }, { status: 404 })

  await prisma.cartItem.delete({ where: { id } })

  const cart = await prisma.cart.findUnique({
    where: { id: cartId },
    include: { items: { include: { book: true }, orderBy: { createdAt: "asc" } } },
  })
  return NextResponse.json(cart)
}
