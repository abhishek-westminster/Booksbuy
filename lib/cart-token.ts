import { cookies } from "next/headers"
import { randomUUID } from "crypto"

const CART_COOKIE = "cart_id"
const MAX_AGE = 60 * 60 * 24 * 30

export async function getOrCreateCartId(): Promise<string> {
  const cookieStore = await cookies()
  const existing = cookieStore.get(CART_COOKIE)?.value
  if (existing) return existing
  const newId = randomUUID()
  cookieStore.set(CART_COOKIE, newId, {
    httpOnly: true,
    maxAge: MAX_AGE,
    sameSite: "lax",
    path: "/",
  })
  return newId
}

export async function getCartId(): Promise<string | null> {
  const cookieStore = await cookies()
  return cookieStore.get(CART_COOKIE)?.value ?? null
}
