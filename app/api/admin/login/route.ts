import { NextRequest, NextResponse } from "next/server"
import { signAdminToken, verifyPassword } from "@/lib/auth"

export async function POST(request: NextRequest) {
  const body = await request.json()
  const username = String(body?.username ?? "")
  const password = String(body?.password ?? "")

  const adminUsername = process.env.ADMIN_USERNAME
  const adminHash = process.env.ADMIN_PASSWORD_HASH

  if (!adminUsername || !adminHash) {
    return NextResponse.json({ error: "Admin not configured" }, { status: 500 })
  }

  const usernameOk = username === adminUsername
  const passwordOk = await verifyPassword(password, adminHash)

  if (!usernameOk || !passwordOk) {
    return NextResponse.json({ error: "Invalid credentials" }, { status: 401 })
  }

  const token = await signAdminToken()
  const res = NextResponse.json({ ok: true })
  res.cookies.set("admin_token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  })
  return res
}
