"use client"

import { useSyncExternalStore } from "react"

const KEY = "booksbuy-recently-viewed"
const MAX = 8

let cachedIds: string[] = []
let cachedRaw: string | null = null

function readIds(): string[] {
  if (typeof window === "undefined") return EMPTY
  const raw = localStorage.getItem(KEY)
  if (raw === cachedRaw) return cachedIds
  cachedRaw = raw
  cachedIds = raw ? (JSON.parse(raw) as string[]) : []
  return cachedIds
}

const EMPTY: string[] = []

const listeners = new Set<() => void>()

function subscribe(cb: () => void) {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}

function notify() {
  cachedRaw = null
  listeners.forEach((l) => l())
}

export function useRecentlyViewed() {
  const ids = useSyncExternalStore(subscribe, readIds, () => EMPTY)

  const addRecentlyViewed = (id: string) => {
    if (typeof window === "undefined") return
    const current = readIds()
    const next = [id, ...current.filter((x) => x !== id)].slice(0, MAX)
    localStorage.setItem(KEY, JSON.stringify(next))
    notify()
  }

  return { ids, addRecentlyViewed }
}
