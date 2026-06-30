import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { isAuthenticated } from "@/lib/auth"
import { bookSchema } from "@/lib/validations/book"

export async function POST(request: NextRequest) {
  const authed = await isAuthenticated()
  if (!authed)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const body = await request.json()
  const parsed = bookSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.issues },
      { status: 400 }
    )
  }

  const data = parsed.data
  const price = Math.round(data.originalPrice * 0.6)

  const book = await prisma.book.create({
    data: {
      title: data.title,
      author: data.author,
      classGrade: data.classGrade,
      stream: data.stream,
      subject: data.subject as never,
      bookType: data.bookType,
      condition: data.condition,
      originalPrice: data.originalPrice,
      price,
      stock: data.stock,
      description: data.description,
      frontCoverImage: data.frontCoverImage,
      backCoverImage: data.backCoverImage,
    },
  })

  return NextResponse.json(book, { status: 201 })
}
