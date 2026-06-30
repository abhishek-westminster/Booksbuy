import { NextResponse } from "next/server"
import { getBookById } from "@/lib/queries/book"

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const book = await getBookById(id)
  if (!book) return NextResponse.json({ error: "Not found" }, { status: 404 })
  return NextResponse.json(book)
}
