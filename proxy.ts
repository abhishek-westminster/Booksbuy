import { NextRequest, NextResponse } from "next/server"

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  const isAdminApi =
    pathname.startsWith("/api/admin") && !pathname.startsWith("/api/admin/login")
  const isAdminPage =
    pathname.startsWith("/admin") && !pathname.startsWith("/admin/login")

  if (isAdminApi || isAdminPage) {
    const token = request.cookies.get("admin_token")?.value
    if (!token) {
      if (isAdminApi)
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
      return NextResponse.redirect(new URL("/admin/login", request.url))
    }
  }

  return NextResponse.next()
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*"],
}
