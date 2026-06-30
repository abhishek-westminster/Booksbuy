import { prisma } from "@/lib/prisma"

export async function getBooks(filters: {
  classGrade?: string
  stream?: string
  subject?: string
  bookType?: string
  search?: string
  page?: number
  limit?: number
}) {
  const {
    classGrade,
    stream,
    subject,
    bookType,
    search,
    page = 1,
    limit = 24,
  } = filters

  const where: Record<string, unknown> = {
    deletedAt: null,
  }

  if (classGrade) where.classGrade = classGrade
  if (stream) where.stream = stream
  if (subject) where.subject = subject
  if (bookType) where.bookType = bookType
  if (search) {
    where.OR = [
      { title: { contains: search } },
      { author: { contains: search } },
    ]
  }

  const [data, total] = await Promise.all([
    prisma.book.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: "desc" },
    }),
    prisma.book.count({ where }),
  ])

  return { data, total, page }
}

export async function getBookById(id: string) {
  return prisma.book.findFirst({
    where: { id, deletedAt: null },
    include: {
      reviews: {
        where: { hidden: false },
        orderBy: { createdAt: "desc" },
      },
    },
  })
}

export async function getRelatedBooks(book: {
  id: string
  subject: string
  stream: string
  classGrade: string
}) {
  const where: Record<string, unknown> = {
    id: { not: book.id },
    subject: book.subject,
    stream: book.stream,
    classGrade: book.classGrade,
    deletedAt: null,
    stock: { gt: 0 },
  }
  return prisma.book.findMany({
    where,
    take: 6,
    orderBy: { createdAt: "desc" },
  })
}

export async function getFeaturedBooks() {
  return prisma.book.findMany({
    where: {
      deletedAt: null,
      stock: { gt: 0 },
    },
    take: 8,
    orderBy: { createdAt: "desc" },
  })
}
