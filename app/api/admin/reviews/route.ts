import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { isAuthenticated } from "@/lib/auth"

export async function GET(request: NextRequest) {
  const authed = await isAuthenticated()
  if (!authed)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const hiddenParam = request.nextUrl.searchParams.get("hidden")
  const where =
    hiddenParam === "true"
      ? { hidden: true }
      : hiddenParam === "false"
        ? { hidden: false }
        : undefined

  const reviews = await prisma.review.findMany({
    where,
    include: { book: { select: { id: true, title: true } } },
    orderBy: { createdAt: "desc" },
  })
  return NextResponse.json(reviews)
}
