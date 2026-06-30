import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { isAuthenticated } from "@/lib/auth"
import type { OrderStatus } from "@/app/generated/prisma/client"

export async function GET(request: NextRequest) {
  const authed = await isAuthenticated()
  if (!authed)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const status = request.nextUrl.searchParams.get("status") as OrderStatus | null
  const where = status ? { status } : undefined

  const orders = await prisma.order.findMany({
    where,
    include: { items: true },
    orderBy: { createdAt: "desc" },
  })
  return NextResponse.json(orders)
}
