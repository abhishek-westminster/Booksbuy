import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const page = Number(request.nextUrl.searchParams.get("page")) || 1
  const limit = 10
  const reviews = await prisma.review.findMany({
    where: { bookId: id, hidden: false },
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * limit,
    take: limit,
  })
  const total = await prisma.review.count({ where: { bookId: id, hidden: false } })
  return NextResponse.json({ data: reviews, total, page })
}
