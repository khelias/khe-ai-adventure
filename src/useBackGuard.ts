import { useEffect, useEffectEvent } from 'react'

// Marks the guard's history entry. There is one at most, also after a reload.
const GUARD = 'guard'
// Or that of a closed rooms menu over it (@khelias/ui/back), from which one step back goes past both.
const onGuard = () => {
  const state = window.history.state as string | { kheLayers?: { under?: unknown } } | null
  return state === GUARD || (typeof state === 'object' && state?.kheLayers?.under === GUARD)
}
// The entry goes a moment after its guard, so a guard that follows at once takes it over: the
// browser may run a back() and the pushState() after it in either order.
let removal: ReturnType<typeof setTimeout> | undefined
function dropEntry(): void {
  clearTimeout(removal)
  removal = setTimeout(() => { if (onGuard()) window.history.back() })
}

// Open sheets, newest last: the back gesture closes the newest before it means anything else.
const openSheets: (() => void)[] = []

export function useSheetBack(open: boolean, onClose: () => void): void {
  const close = useEffectEvent(onClose)

  useEffect(() => {
    if (!open) return undefined
    const closeSheet = () => close()
    openSheets.push(closeSheet)
    return () => {
      openSheets.splice(openSheets.indexOf(closeSheet), 1)
    }
  }, [open])
}

// While active, the back gesture stays in the app: one history entry sits on top of the page,
// and going back from it closes the open sheet or calls onBack, and puts the entry back. An
// installed app on Android would otherwise close and lose the game.
export function useBackGuard(active: boolean, onBack: () => void): void {
  const handleBack = useEffectEvent(onBack)

  useEffect(() => {
    if (!active) {
      // One that a reload left behind.
      if (onGuard()) dropEntry()
      return undefined
    }
    window.history.scrollRestoration = 'manual'
    clearTimeout(removal)
    if (!onGuard()) window.history.pushState(GUARD, '')
    const onPopState = () => {
      window.history.pushState(GUARD, '')
      const closeSheet = openSheets.at(-1)
      if (closeSheet) closeSheet()
      else handleBack()
    }
    window.addEventListener('popstate', onPopState)
    return () => {
      window.removeEventListener('popstate', onPopState)
      dropEntry()
    }
  }, [active])
}
