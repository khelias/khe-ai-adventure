import type { Action, Refusal, RoomView } from '../../proxy/game/types'

const API = '/adventure/api/rooms'
// The server says something every 25 s. Longer than this and the line is dead, whatever the browser thinks.
const SILENCE = 40_000
// The first picture comes at once. After a phone has slept, the browser may try a dead line first,
// and only giving up on it opens a new one.
const FIRST = 5000
const ANSWER = 15_000
// Cloudflare shuts an address out for 10 s when a whole table answers at once; these reach past it.
const TRIES = 7

export interface Seat { code: string; key: string }
export type Link = 'connecting' | 'open' | 'lost' | 'gone'
export type Outcome = Refusal | 'gone' | 'offline' | 'busy' | 'guesses' | 'unchecked' | null

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))
// Grows to 8 s, with a spread, so six phones do not come back in the same instant.
const pause = (attempt: number) => Math.min(8000, 500 * 2 ** attempt) * (0.6 + Math.random() * 0.8)

async function post(path: string, body: unknown, key?: string): Promise<Response | null> {
  for (let attempt = 0; attempt < TRIES; attempt++) {
    if (attempt > 0) await wait(pause(attempt - 1))
    try {
      const res = await fetch(API + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: `Bearer ${key}` } : {}) },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(ANSWER),
      })
      // Too many at once, or the server is restarting: the same request a moment later is safe,
      // because every action names the moment it is for, and a seat is asked for by a name of its own.
      if (res.status !== 429 && res.status < 500) return res
    } catch {
      // No network; try again like above.
    }
  }
  return null
}

async function seatFrom(res: Response | null): Promise<Seat | 'gone' | 'full' | 'busy' | 'guesses' | 'offline'> {
  if (!res) return 'offline'
  if (res.ok) return (await res.json()) as Seat
  const { error } = (await res.json().catch(() => ({}))) as { error?: string }
  return error === 'gone' || error === 'full' || error === 'busy' || error === 'guesses' ? error : 'offline'
}

const newAsk = () => crypto.randomUUID().replaceAll('-', '')

export const createRoom = async (options: { mode: RoomView['mode']; language: RoomView['language']; kids: boolean }) =>
  seatFrom(await post('', { ...options, ask: newAsk() }))

export const joinRoom = async (code: string) => seatFrom(await post(`/${encodeURIComponent(code)}/join`, { ask: newAsk() }))

export async function sendAction(seat: Seat, action: Action): Promise<Outcome> {
  const res = await post(`/${seat.code}/act`, action, seat.key)
  if (!res) return 'offline'
  if (res.ok) return null
  if (res.status === 404) return 'gone'
  // A page from nginx or Cloudflare instead of the server's own answer.
  return ((await res.json().catch(() => ({ error: 'offline' }))) as { error: Refusal | 'offline' }).error
}

// Keeps the room's picture coming until it is stopped or the room is gone.
export function follow(seat: Seat, onView: (view: RoomView) => void, onLink: (link: Link) => void): () => void {
  let stopped = false
  let current: AbortController | null = null
  let heard = Date.now()
  let patience = FIRST
  let wake: () => void = () => {}

  async function read(signal: AbortSignal) {
    const res = await fetch(`${API}/${seat.code}/stream`, { headers: { Authorization: `Bearer ${seat.key}` }, signal, cache: 'no-store' })
    if (res.status === 404) return 'gone'
    if (!res.ok || !res.body) return 'failed'
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
    let rest = ''
    for (;;) {
      const { done, value } = await reader.read()
      if (done) return 'closed'
      heard = Date.now()
      patience = SILENCE
      const parts = (rest + value).split('\n\n')
      rest = parts.pop() ?? ''
      // Only the newest picture matters.
      const last = parts.findLast((part) => part.startsWith('data: '))
      if (last) {
        onLink('open')
        onView(JSON.parse(last.slice(6)) as RoomView)
      }
    }
  }

  async function run() {
    onLink('connecting')
    for (let attempt = 0; !stopped; attempt++) {
      current = new AbortController()
      const began = (heard = Date.now())
      patience = FIRST
      const how = await read(current.signal).catch(() => 'failed')
      if (stopped) return
      if (how === 'gone') return onLink('gone')
      if (heard > began) attempt = 0
      onLink('lost')
      await Promise.race([wait(pause(attempt)), new Promise<void>((done) => { wake = done })])
    }
  }

  // A phone that was locked comes back with a line that looks open and is not, so ask again at once.
  const back = () => {
    if (document.visibilityState === 'hidden') return
    if (Date.now() - heard > FIRST) current?.abort()
    wake()
  }
  const watch = setInterval(() => { if (Date.now() - heard > patience) current?.abort() }, 1000)
  document.addEventListener('visibilitychange', back)
  window.addEventListener('online', back)
  void run()

  return () => {
    stopped = true
    clearInterval(watch)
    document.removeEventListener('visibilitychange', back)
    window.removeEventListener('online', back)
    current?.abort()
    wake()
  }
}
