import { NextRequest, NextResponse } from "next/server"
import { writeFile, mkdir } from "fs/promises"
import { existsSync } from "fs"
import { join } from "path"
import { randomUUID } from "crypto"
import { isAuthenticated } from "@/lib/auth"

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"]
const MAX_SIZE = 4 * 1024 * 1024

export async function POST(request: NextRequest) {
  const authed = await isAuthenticated()
  if (!authed)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const formData = await request.formData()
  const file = formData.get("file") as File
  if (!file) return NextResponse.json({ error: "No file" }, { status: 400 })
  if (!ALLOWED_TYPES.includes(file.type))
    return NextResponse.json({ error: "Invalid type" }, { status: 400 })
  if (file.size > MAX_SIZE)
    return NextResponse.json({ error: "File too large" }, { status: 400 })

  const ext = file.type.split("/")[1]
  const filename = `${randomUUID()}.${ext}`
  const uploadsDir = join(process.cwd(), "public", "uploads")
  if (!existsSync(uploadsDir)) await mkdir(uploadsDir, { recursive: true })

  const bytes = await file.arrayBuffer()
  await writeFile(join(uploadsDir, filename), Buffer.from(bytes))

  return NextResponse.json({ url: `/uploads/${filename}` })
}
