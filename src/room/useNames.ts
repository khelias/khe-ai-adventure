import { useEffect, useReducer, useRef } from 'react'
import type { Outcome } from './connection'
import type { Room } from './useRoom'

// Names are typed one after another faster than the server answers: each leaves the field at once
// and waits here for its turn, so they sit down in the order they were written.
export interface Names {
  // What the field holds.
  text: string
  waiting: string[]
  refused: { name: string; outcome: NonNullable<Outcome> }[]
  // The refused name that stands in the field again.
  back: string | null
  // The player is at the field: asked for it, or is writing in it.
  open: boolean
}

export type NameEvent =
  | { type: 'opened' }
  | { type: 'typed'; text: string }
  | { type: 'sent'; name: string }
  | { type: 'answered'; name: string; outcome: Outcome }
  | { type: 'doubled'; name: string }

export const NO_NAMES: Names = { text: '', waiting: [], refused: [], back: null, open: false }

const without = (refused: Names['refused'], name: string) => refused.filter((r) => r.name !== name)
const withRefusal = (refused: Names['refused'], name: string, outcome: NonNullable<Outcome>) => [...without(refused, name), { name, outcome }]

export function nextNames(now: Names, event: NameEvent): Names {
  switch (event.type) {
    case 'opened':
      return { ...now, open: true }
    // A refusal goes when its name is corrected in the field. When the next name is typed over it,
    // or was begun before the refusal came, it stays until the name after that is begun.
    case 'typed': {
      const another = event.text !== '' && event.text[0]!.toLowerCase() !== now.text[0]?.toLowerCase()
      const over = another || (now.text.length > 2 && event.text.length === 1)
      const refused = now.text === '' ? [] : now.back !== null && !over ? without(now.refused, now.back) : now.refused
      return { ...now, text: event.text, open: true, back: null, refused }
    }
    case 'sent':
      return { text: '', back: null, open: false, waiting: [...now.waiting, event.name], refused: without(now.refused, event.name) }
    case 'doubled':
      return { ...now, back: event.name, refused: withRefusal(now.refused, event.name, 'taken') }
    case 'answered': {
      const waiting = now.waiting.filter((name) => name !== event.name)
      if (event.outcome === null) {
        // Written again while it was on its way, and now it is in.
        const again = now.back === event.name ? { text: '', back: null, open: false } : null
        return { ...now, ...again, waiting, refused: without(now.refused, event.name) }
      }
      return {
        ...now,
        text: now.text === '' ? event.name : now.text,
        back: now.text === '' ? event.name : now.back,
        waiting,
        refused: withRefusal(now.refused, event.name, event.outcome),
      }
    }
  }
}

// `own`: the names on this phone already. The server takes one of them again for a repeated request.
export function useNames(send: Room['send'], own: string[]) {
  const [names, tell] = useReducer(nextNames, NO_NAMES)
  const queue = useRef<Promise<void>>(Promise.resolve())
  // Whoever leaves the lobby takes along the names that were not sent yet.
  const here = useRef(true)
  useEffect(() => {
    here.current = true
    return () => { here.current = false }
  }, [])
  const submit = () => {
    const name = names.text.trim()
    if (!name) return
    if (own.includes(name) || names.waiting.includes(name)) return tell({ type: 'doubled', name })
    tell({ type: 'sent', name })
    queue.current = queue.current.then(async () => {
      if (here.current) tell({ type: 'answered', name, outcome: await send({ type: 'join', name }) })
    })
  }
  return { ...names, begin: () => tell({ type: 'opened' }), type: (text: string) => tell({ type: 'typed', text }), submit }
}
