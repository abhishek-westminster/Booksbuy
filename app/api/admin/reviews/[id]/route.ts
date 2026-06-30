import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { isAuthenticated } from "@/lib/auth"

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const authed = await isAuthenticated()
  if (!authed)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { id } = await params
  const body = await req.json()

  const review = await prisma.review.findUnique({ where: { id } })
  if (!review)
    return NextResponse.json({ error: "Not found" }, { status: 404 })

  const hidden = Boolean(body.hidden)

  if (hidden && !review.hidden) {
    await prisma.$transaction([
      prisma.review.update({ where: { id }, data: { hidden: true } }),
      prisma.book.update({
        where: { id: review.bookId },
        data: {
          ratingSum: { decrement: review.rating },
          ratingCount: { decrement: 1 },
        },
      }),
    ])
  } else if (!hidden && review.hidden) {
    await prisma.$transaction([
      prisma.review.update({ where: { id }, data: { hidden: false } }),
      prisma.book.update({
        where: { id: review.bookId },
        data: {
          ratingSum: { increment: review.rating },
          ratingCount: { increment: 1 },
        },
      }),
    ])
  }

  const updated = await prisma.review.findUnique({ where: { id } })
  return NextResponse.json(updated)
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const authed = await isAuthenticated()
  if (!authed)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { id } = await params
  const review = await prisma.review.findUnique({ where: { id } })
  if (!review)
    return NextResponse.json({ error: "Not found" }, { status: 404 })

  if (!review.hidden) {
    await prisma.$transaction([
      prisma.review.delete({ where: { id } }),
      prisma.book.update({
        where: { id: review.bookId },
        data: {
          ratingSum: { decrement: review.rating },
          ratingCount: { decrement: 1 },
        },
      }),
    ])
  } else {
    await prisma.review.delete({ where: { id } })
  }

  return NextResponse.json({ ok: true })
}
