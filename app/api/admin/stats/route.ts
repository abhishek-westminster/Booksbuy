import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { isAuthenticated } from "@/lib/auth"

export async function GET() {
  const authed = await isAuthenticated()
  if (!authed)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const [totalBooks, totalOrders, pendingOrders, recentOrders, lowStockBooks, revenueAgg] =
    await Promise.all([
      prisma.book.count({ where: { deletedAt: null } }),
      prisma.order.count(),
      prisma.order.count({ where: { status: "PENDING" } }),
      prisma.order.findMany({
        take: 5,
        orderBy: { createdAt: "desc" },
        include: { items: true },
      }),
      prisma.book.findMany({
        where: { deletedAt: null, stock: { lte: 2 } },
        take: 10,
        orderBy: { stock: "asc" },
      }),
      prisma.order.aggregate({
        where: { status: "DELIVERED" },
        _sum: { total: true },
      }),
    ])

  return NextResponse.json({
    totalBooks,
    totalOrders,
    pendingOrders,
    totalRevenue: revenueAgg._sum.total ?? 0,
    recentOrders,
    lowStockBooks,
  })
}
