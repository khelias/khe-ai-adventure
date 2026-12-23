import { useEffect, useEffectEvent } from 'react'

// What is half done when the clock runs out counts as it is.
export function useTimeUp(until: number | null, act: () => void): void {
  const now = useEffectEvent(act)
  useEffect(() => {
    if (until === null) return undefined
    const timer = setTimeout(() => now(), Math.max(0, until - Date.now()))
    return () => clearTimeout(timer)
  }, [until])
}
