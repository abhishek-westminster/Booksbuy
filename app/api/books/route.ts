import { NextRequest, NextResponse } from "next/server"
import { getBooks } from "@/lib/queries/book"

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const result = await getBooks({
    classGrade: params.get("classGrade") || params.get("classLevel") || undefined,
    stream: params.get("stream") || undefined,
    subject: params.get("subject") || undefined,
    bookType: params.get("bookType") || undefined,
    search: params.get("search") || undefined,
    page: Number(params.get("page")) || 1,
    limit: Number(params.get("limit")) || 24,
  })
  return NextResponse.json(result)
}
