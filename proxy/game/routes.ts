import { json, Router, type Request } from 'express'
import type { Addresses } from './addresses.ts'
import { textOf } from './engine.ts'
import type { Rooms } from './rooms.ts'
import { LANGUAGES, type Action } from './types.ts'

const is = {
  text: (v: unknown): v is string => typeof v === 'string',
  yes: (v: unknown): v is boolean => typeof v === 'boolean',
  whole: (v: unknown): v is number => Number.isInteger(v),
}
type Check = (typeof is)[keyof typeof is]
const FIELDS: Record<Action['type'], Record<string, Check>> = {
  join: { name: is.text },
  rename: { player: is.text, name: is.text },
  leave: { player: is.text },
  kids: { on: is.yes },
  start: {},
  next: { round: is.whole, phase: is.text },
  write: { player: is.text, round: is.whole, phase: is.text, text: is.text },
  change: { player: is.text, round: is.whole, phase: is.text },
  twist: { by: is.text, round: is.whole, text: is.text },
  bet: { player: is.text, round: is.whole, saved: is.yes },
  again: {},
  clear: {},
}

function readAction(body: unknown): Action | null {
  if (!body || typeof body !== 'object') return null
  const given = body as Record<string, unknown>
  if (!is.text(given.type) || !Object.hasOwn(FIELDS, given.type)) return null
  const fields = Object.entries(FIELDS[given.type as Action['type']])
  return fields.every(([name, ok]) => ok(given[name])) ? (given as unknown as Action) : null
}

// The browser makes one for every seat it asks for (rooms.ts, `ask`).
const askOf = (body: unknown) => {
  const ask = (body as { ask?: unknown } | undefined)?.ask
  return is.text(ask) && /^[0-9a-f]{32}$/.test(ask) ? ask : null
}

const keyOf = (req: Request) => /^Bearer (.+)$/.exec(req.get('authorization') ?? '')?.[1]
const codeOf = (req: Request) => String(req.params.code).toUpperCase()

export function roomRoutes(rooms: Rooms, addresses: Addresses) {
  const router = Router()
  router.use(json({ limit: '4kb' }))

  router.post('/', (req, res) => {
    const { mode, language, kids } = (req.body ?? {}) as Record<string, unknown>
    const ask = askOf(req.body)
    const lang = LANGUAGES.find((l) => l === language)
    if ((mode !== 'phones' && mode !== 'table') || !lang || typeof kids !== 'boolean' || !ask) return void res.status(400).json({ error: 'bad' })
    const before = rooms.given(ask)
    if (before) return void res.status(201).json(before)
    const name = addresses.name(req)
    if (addresses.spent('rooms', name)) return void res.status(409).json({ error: 'busy' })
    const made = rooms.create(mode, lang, kids, ask, name)
    if (!made) return void res.status(409).json({ error: 'busy' })
    addresses.count('rooms', name)
    res.status(201).json(made)
  })

  router.post('/:code/join', (req, res) => {
    const ask = askOf(req.body)
    if (!ask) return void res.status(400).json({ error: 'bad' })
    const before = rooms.given(ask)
    if (before) return void res.status(201).json(before)
    const name = addresses.name(req)
    const network = addresses.network(req)
    if (addresses.spent('misses', name) || addresses.spent('networkMisses', network)) return void res.status(409).json({ error: 'guesses' })
    const joined = rooms.join(codeOf(req), ask)
    if (joined === 'gone') {
      addresses.count('misses', name)
      addresses.count('networkMisses', network)
      res.status(404).json({ error: 'gone' })
    }
    else if (joined === 'full') res.status(409).json({ error: 'full' })
    else res.status(201).json(joined)
  })

  // An event stream read with fetch, not EventSource: the key stays out of the address and the
  // logs, and a 429 or a 503 can be tried again (docs/decisions/0007).
  router.get('/:code/stream', (req, res) => {
    // The page tries a 503 again, so a place that comes free is taken.
    if (!addresses.stream(req, res)) return void res.status(503).json({ error: 'busy' })
    res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' })
    if (!rooms.connect(codeOf(req), keyOf(req), res)) res.status(404).type('json').json({ error: 'gone' })
  })

  router.post('/:code/act', async (req, res) => {
    const action = readAction(req.body)
    if (!action) return void res.status(400).json({ error: 'bad' })
    if (textOf(action)) {
      const name = addresses.name(req)
      if (addresses.spent('texts', name)) return void res.status(409).json({ error: 'busy' })
      addresses.count('texts', name)
    }
    const refusal = await rooms.act(codeOf(req), keyOf(req), action)
    if (refusal === 'gone') res.status(404).json({ error: 'gone' })
    else if (refusal) res.status(409).json({ error: refusal })
    else res.status(204).end()
  })

  return router
}
