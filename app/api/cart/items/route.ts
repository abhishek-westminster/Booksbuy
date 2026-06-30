import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getOrCreateCartId } from "@/lib/cart-token"

export async function POST(request: NextRequest) {
  const { bookId, quantity = 1 } = await request.json()
  const cartId = await getOrCreateCartId()

  const book = await prisma.book.findFirst({ where: { id: bookId, deletedAt: null } })
  if (!book) return NextResponse.json({ error: "Book not found" }, { status: 404 })
  if (book.stock < 1) return NextResponse.json({ error: "Out of stock" }, { status: 400 })

  let cart = await prisma.cart.findUnique({ where: { id: cartId } })
  if (!cart) {
    cart = await prisma.cart.create({ data: { id: cartId } })
  }

  const existing = await prisma.cartItem.findUnique({
    where: { cartId_bookId: { cartId, bookId } },
  })

  if (existing) {
    const newQty = Math.min(existing.quantity + quantity, book.stock)
    await prisma.cartItem.update({
      where: { id: existing.id },
      data: { quantity: newQty },
    })
  } else {
    await prisma.cartItem.create({
      data: { cartId, bookId, quantity: Math.min(quantity, book.stock) },
    })
  }

  const updated = await prisma.cart.findUnique({
    where: { id: cartId },
    include: { items: { include: { book: true }, orderBy: { createdAt: "asc" } } },
  })
  return NextResponse.json(updated)
}
