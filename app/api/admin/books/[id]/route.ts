import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { isAuthenticated } from "@/lib/auth"
import { bookSchema } from "@/lib/validations/book"
import { Prisma } from "@/app/generated/prisma/client"

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const authed = await isAuthenticated()
  if (!authed)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { id } = await params
  const body = await request.json()
  const parsed = bookSchema.partial().safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.issues },
      { status: 400 }
    )
  }

  const d = parsed.data
  const data: Prisma.BookUpdateInput = {}

  if (d.title !== undefined) data.title = d.title
  if (d.author !== undefined) data.author = d.author
  if (d.classGrade !== undefined) data.classGrade = d.classGrade
  if (d.stream !== undefined) data.stream = d.stream
  if (d.subject !== undefined) data.subject = d.subject as never
  if (d.bookType !== undefined) data.bookType = d.bookType
  if (d.condition !== undefined) data.condition = d.condition
  if (d.originalPrice !== undefined) {
    data.originalPrice = d.originalPrice
    data.price = Math.round(d.originalPrice * 0.6)
  }
  if (d.stock !== undefined) data.stock = d.stock
  if (d.description !== undefined) data.description = d.description
  if (d.frontCoverImage !== undefined) data.frontCoverImage = d.frontCoverImage
  if (d.backCoverImage !== undefined) data.backCoverImage = d.backCoverImage

  const book = await prisma.book.update({
    where: { id },
    data,
  })

  return NextResponse.json(book)
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const authed = await isAuthenticated()
  if (!authed)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { id } = await params
  await prisma.book.update({
    where: { id },
    data: { deletedAt: new Date() },
  })
  return NextResponse.json({ ok: true })
}
