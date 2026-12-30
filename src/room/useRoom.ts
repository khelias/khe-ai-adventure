import { useCallback, useEffect, useState } from 'react'
import type { Action, RoomView } from '../../proxy/game/types'
import { follow, sendAction, type Link, type Outcome, type Seat } from './connection'

// `watches`: came when the game was on, and looks on until the next one.
export interface Place extends Seat { tv: boolean; watches?: boolean }

const KEY = 'adventure-room'

// A browser that forbids storage throws on the very name of it, so each is reached inside a try.
// The game then plays on, and only forgets the place on a reload.
function read(storage: () => Storage): Place | null {
  try {
    const kept = JSON.parse(storage().getItem(KEY) ?? 'null') as Place | null
    return kept && typeof kept.code === 'string' && typeof kept.key === 'string' ? kept : null
  } catch {
    return null
  }
}

// This tab's place comes back by itself after a reload. One left by a closed tab is only offered,
// because the same browser may be opened again to be the TV.
const keptPlace = () => read(() => sessionStorage)
export const leftPlace = () => read(() => localStorage)

function keep(place: Place | null) {
  for (const storage of [() => sessionStorage, () => localStorage]) {
    try {
      if (place) storage().setItem(KEY, JSON.stringify(place))
      else storage().removeItem(KEY)
    } catch {
      // Nothing to keep it in.
    }
  }
}

export interface Room {
  place: Place
  view: RoomView | null
  // When the phase closes, on this device's own clock.
  until: number | null
  // How long the whole phase is.
  lasts: number | null
  link: Link
  send: (action: Action) => Promise<Outcome>
}

export function useRoom(): { room: Room | null; enter: (place: Place) => void; leave: () => void } {
  const [place, setPlace] = useState(keptPlace)
  const [state, setState] = useState<{ view: RoomView | null; until: number | null }>({ view: null, until: null })
  const [link, setLink] = useState<Link>('connecting')

  useEffect(() => {
    if (!place) return undefined
    return follow(place, (view) => setState({ view, until: view.left === null ? null : Date.now() + view.left }), (next) => {
      setLink(next)
      if (next === 'gone') keep(null)
    })
  }, [place])

  const enter = useCallback((next: Place) => {
    keep(next)
    setState({ view: null, until: null })
    setLink('connecting')
    setPlace(next)
  }, [])
  const leave = useCallback(() => {
    keep(null)
    setPlace(null)
  }, [])
  const send = useCallback((action: Action): Promise<Outcome> => (place ? sendAction(place, action) : Promise.resolve('gone')), [place])

  return { room: place && { place, ...state, lasts: state.view?.lasts ?? null, link, send }, enter, leave }
}
