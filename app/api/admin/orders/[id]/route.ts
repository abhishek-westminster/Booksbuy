import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { isAuthenticated } from "@/lib/auth"
import { Prisma } from "@/app/generated/prisma/client"

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const authed = await isAuthenticated()
  if (!authed)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { id } = await params
  const order = await prisma.order.findUnique({
    where: { id },
    include: { items: true, reviews: true },
  })
  if (!order)
    return NextResponse.json({ error: "Not found" }, { status: 404 })
  return NextResponse.json(order)
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const authed = await isAuthenticated()
  if (!authed)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { id } = await params
  const body = await req.json()

  if (body.status === "CANCELLED") {
    const order = await prisma.order.findUnique({
      where: { id },
      include: { items: true },
    })
    if (order && order.status !== "CANCELLED") {
      await prisma.$transaction([
        ...order.items.map((item) =>
          prisma.book.update({
            where: { id: item.bookId },
            data: { stock: { increment: item.quantity } },
          })
        ),
        prisma.order.update({
          where: { id },
          data: { status: "CANCELLED" },
        }),
      ])
      return NextResponse.json({ ok: true })
    }
  }

  const data: Prisma.OrderUpdateInput = {}
  if (body.status) data.status = body.status
  if (body.paymentStatus) data.paymentStatus = body.paymentStatus

  const updated = await prisma.order.update({ where: { id }, data })
  return NextResponse.json(updated)
}
