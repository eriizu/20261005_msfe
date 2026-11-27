import { useCallback, useSyncExternalStore } from "react"

const STORAGE_KEY = "morningstar.favourites"
const listeners = new Set<() => void>()

let cachedRaw: string | null | undefined
let cached: string[] = []

function read(): string[] {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(STORAGE_KEY)
  } catch {
    // Storage blocked: no favourites.
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw
    try {
      const parsed: unknown = raw ? JSON.parse(raw) : []
      cached = Array.isArray(parsed) ? parsed.filter((s) => typeof s === "string") : []
    } catch {
      cached = []
    }
  }
  return cached
}

function write(next: string[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // Storage blocked: keep the change for this page only.
    cachedRaw = JSON.stringify(next)
    cached = next
  }
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  // Other tabs.
  const onStorage = (e: StorageEvent) => e.key === STORAGE_KEY && listener()
  window.addEventListener("storage", onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener("storage", onStorage)
  }
}

/** Favourite stops, in the order they were added, stored on the device. */
export function useFavourites() {
  const favourites = useSyncExternalStore(subscribe, read)

  const toggle = useCallback((stop: string) => {
    const current = read()
    write(current.includes(stop) ? current.filter((s) => s !== stop) : [...current, stop])
  }, [])

  return { favourites, toggle }
}
