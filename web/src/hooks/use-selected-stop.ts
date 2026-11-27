import { useCallback, useEffect, useState } from "react"

const fromUrl = () => new URLSearchParams(location.search).get("stop")

/**
 * Selected stop, kept in the `?stop=` query param; `null` is the home page.
 * Each change adds a history entry, so "back" returns home.
 */
export function useSelectedStop() {
  const [stop, setStopState] = useState<string | null>(fromUrl)

  useEffect(() => {
    const onPop = () => setStopState(fromUrl())
    window.addEventListener("popstate", onPop)
    return () => window.removeEventListener("popstate", onPop)
  }, [])

  const setStop = useCallback((next: string | null) => {
    if (next === fromUrl()) return
    setStopState(next)
    const url = new URL(location.href)
    if (next) url.searchParams.set("stop", next)
    else url.searchParams.delete("stop")
    history.pushState(null, "", url)
  }, [])

  return [stop, setStop] as const
}
