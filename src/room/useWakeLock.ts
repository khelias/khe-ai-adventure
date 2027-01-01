import { useEffect } from 'react'

// Keeps the screen on while the component is there. The browser lets go of the lock whenever the
// page is hidden, so it is asked for again when the page is back. Where there is no such thing, or
// the phone is low on battery and refuses, the screen goes dark as it always has.
export function useWakeLock(): void {
  useEffect(() => {
    if (!('wakeLock' in navigator)) return undefined
    let over = false
    let lock: WakeLockSentinel | null = null
    const letGo = (held: WakeLockSentinel | null) => { held?.release().catch(() => {}) }
    const ask = async () => {
      if (document.visibilityState === 'hidden') return
      try {
        const next = await navigator.wakeLock.request('screen')
        if (over) return letGo(next)
        letGo(lock)
        lock = next
      } catch {
        // Refused.
      }
    }
    const back = () => void ask()
    back()
    document.addEventListener('visibilitychange', back)
    return () => {
      over = true
      document.removeEventListener('visibilitychange', back)
      letGo(lock)
    }
  }, [])
}
