import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto'
import type { Response } from 'express'
import { act, newGame, putTwist, putVerdict, setOnline, textOf, tick, viewFor, type Dice, type Game } from './engine.ts'
import { Spent, writtenJudge, type Judge } from './judge.ts'
import { CODE_LENGTH, type Action, type Language, type Mode, type Refusal } from './types.ts'

// No vowels, so a code never spells a word, and none that look or sound alike.
const LETTERS = 'BDFGHJKLMNPRSTV'
const HEARTBEAT = 25_000
const IDLE = 2 * 60 * 60 * 1000
// A room nobody has sat down in and nobody is looking at.
const UNUSED = 5 * 60 * 1000
// When places run out: how long a game may be out of everyone's sight before a new one may take
// its place, with players and without.
const PAUSED = 30 * 60 * 1000
const LEFT = 10_000
// A phone that locks for a moment is not away yet.
const AWAY_AFTER = 20_000
const MAX_DEVICES = 12
// A second tab on the same seat gets a stream of its own. More than this are left from dead lines.
const MAX_STREAMS = 3
// A device that does not read what it is sent is let go; coming back it gets the whole picture.
const MAX_UNREAD = 64 * 1024
const SCREENING = 10_000
const JUDGING = 30_000

// `ask` is the browser's own name for its request, so asking again gives the same seat.
interface Device { id: string; key: Buffer; ask: string; streams: Set<Response>; seen: number }
interface Room { game: Game; devices: Map<string, Device>; touched: number; thinking: boolean; checks: Set<Promise<unknown>>; childNames: Set<string>; owner: string }

function within<T>(ms: number, answer: Promise<T>): Promise<T> {
  let timer: NodeJS.Timeout
  const late = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error(`no answer in ${ms} ms`)), ms) })
  return Promise.race([answer, late]).finally(() => clearTimeout(timer))
}

export interface RoomsOptions {
  judge: Judge
  judging?: number
  maxRooms?: number
  // Rooms one address may hold at the same time.
  maxHeld?: number
  // Whether a new game of this owner may start.
  open?: (owner: string) => boolean
  dice?: Dice
  log?: (line: string) => void
}

export function createRooms({ judge, judging = JUDGING, maxRooms = 200, maxHeld = 10, open = () => true, dice = { random: Math.random, now: Date.now }, log = console.log }: RoomsOptions) {
  const rooms = new Map<string, Room>()
  const fallback = writtenJudge(dice.random)

  // khe-homelab's alert looks for these words. What the players wrote never goes in the log.
  function failed(what: string, err: unknown) {
    if (err instanceof Spent) log(`judge not asked: ${what}, ${err.message}`)
    else log(`proxy: error judge ${what}: ${err instanceof Error ? err.message : String(err)}`)
  }

  function write(stream: Response, line: string) {
    if (stream.writableLength > MAX_UNREAD) stream.destroy()
    else stream.write(line)
  }

  function send(room: Room) {
    for (const device of room.devices.values()) {
      if (device.streams.size === 0) continue
      const line = `data: ${JSON.stringify(viewFor(room.game, device.id, dice))}\n\n`
      for (const stream of device.streams) write(stream, line)
    }
  }

  // Sends the room out, and when it is the judge's turn, asks and sends again.
  async function changed(room: Room) {
    send(room)
    const { game } = room
    if (room.thinking || (game.phase !== 'picking' && game.phase !== 'judging')) return
    room.thinking = true
    const ask = <T>(what: 'twist' | 'verdict', from: (j: Judge) => Promise<T>) =>
      within(judging, Promise.resolve(judge).then(from)).catch((err: unknown) => {
        failed(what, err)
        return from(fallback)
      })
    try {
      if (game.phase === 'picking') putTwist(game, await ask('twist', (j) => j.twist(game, room.owner)), dice)
      else putVerdict(game, await ask('verdict', (j) => j.verdict(game, room.owner)), dice)
    } finally {
      room.thinking = false
    }
    if (rooms.has(game.code)) await changed(room)
  }

  // True when the others may see it, false when not, null when there was no answer.
  async function screened(room: Room, text: string, what: string): Promise<boolean | null> {
    const { game } = room
    let kids: boolean
    let allowed: boolean | null
    // Again when the children's switch was turned while it was being read.
    do {
      kids = game.kids
      const check = within(SCREENING, judge.allows(text, game, room.owner)).catch((err: unknown) => {
        failed('screen', err)
        return null
      })
      room.checks.add(check)
      allowed = await check
      room.checks.delete(check)
    } while (allowed && kids !== game.kids)
    if (allowed === false) log(`judge blocked: ${what} kids=${kids}`)
    if (allowed && kids && what !== 'write' && what !== 'twist') room.childNames.add(text)
    return allowed
  }

  // Names the grown-ups' rules let in are read again for children, each once. Whoever has one that
  // does not pass is asked for another; without an answer it stays, since it has been read before.
  async function readNamesAgain(room: Room) {
    await Promise.all(room.game.players.filter((p) => !room.childNames.has(p.name)).map(async ({ id, name, device }) => {
      if ((await screened(room, name, 'name')) !== false) return
      const still = room.game.players.some((p) => p.id === id && p.name === name)
      if (still && room.game.kids && act(room.game, device, { type: 'leave', player: id }, dice) === null) void changed(room)
    }))
  }

  function addDevice(room: Room, ask: string) {
    const device: Device = { id: randomBytes(6).toString('hex'), key: randomBytes(24), ask, streams: new Set(), seen: dice.now() }
    room.devices.set(device.id, device)
    return device
  }

  const askedBefore = (room: Room, ask: string) => [...room.devices.values()].find((d) => d.ask === ask)

  function seat(room: Room, device: Device) {
    return { code: room.game.code, key: `${device.id}.${device.key.toString('hex')}` }
  }

  function find(code: string, key: string | undefined) {
    const room = rooms.get(code)
    const [id, secret] = (key ?? '').split('.')
    const device = room?.devices.get(id ?? '')
    const given = Buffer.from(secret ?? '', 'hex')
    if (!room || !device || given.length !== device.key.length || !timingSafeEqual(given, device.key)) return null
    room.touched = dice.now()
    return { room, device }
  }

  // Its key opens nothing any more; the device is told that the game is over.
  function drop(room: Room, device: Device) {
    room.devices.delete(device.id)
    room.game.online.delete(device.id)
    for (const stream of device.streams) {
      stream.end()
      setTimeout(() => stream.destroy(), 2000).unref()
    }
  }

  function end(room: Room) {
    rooms.delete(room.game.code)
    for (const device of [...room.devices.values()]) drop(room, device)
  }

  const seated = (room: Room, device: Device) => room.game.players.some((p) => p.device === device.id)

  const unused = (room: Room) =>
    room.game.players.length === 0 && [...room.devices.values()].every((d) => d.streams.size === 0)

  // Frees a place for a new game: an empty room first, then the game left alone for longest.
  function makePlace(among: Room[]): boolean {
    const empty = (room: Room) => room.game.players.length === 0
    const [first] = among
      .filter((room) => [...room.devices.values()].every((d) => d.streams.size === 0) && dice.now() - room.touched > (empty(room) ? LEFT : PAUSED))
      .sort((a, b) => Number(empty(b)) - Number(empty(a)) || a.touched - b.touched)
    if (first) end(first)
    return Boolean(first)
  }

  const clock = setInterval(() => {
    for (const room of rooms.values()) {
      for (const device of room.devices.values()) {
        const silent = device.streams.size > 0 ? 0 : dice.now() - device.seen
        if (silent > AWAY_AFTER && room.game.online.has(device.id)) {
          setOnline(room.game, device.id, false, dice)
          void changed(room)
        }
      }
      const quiet = dice.now() - room.touched
      if (quiet > IDLE || (quiet > UNUSED && unused(room))) end(room)
      // A text that is being screened came in time, so the phase waits for it.
      else if (room.checks.size === 0 && tick(room.game, dice)) void changed(room)
    }
  }, 500)
  // A comment line, so neither nginx nor Cloudflare closes a quiet stream and the phone knows it is alive.
  const heart = setInterval(() => {
    for (const room of rooms.values()) for (const device of room.devices.values()) for (const stream of device.streams) write(stream, ': \n\n')
  }, HEARTBEAT)

  return {
    // The seat this very request has already been given.
    given(ask: string) {
      for (const room of rooms.values()) {
        const device = askedBefore(room, ask)
        if (device) return seat(room, device)
      }
      return null
    },

    // `owner` is the address it is opened from.
    create(mode: Mode, language: Language, kids: boolean, ask: string, owner: string) {
      if (!open(owner)) return null
      const own = [...rooms.values()].filter((room) => room.owner === owner)
      if (own.length >= maxHeld && !makePlace(own)) return null
      if (rooms.size >= maxRooms && !makePlace([...rooms.values()])) return null
      let code: string
      do code = Array.from({ length: CODE_LENGTH }, () => LETTERS[randomInt(LETTERS.length)]).join('')
      while (rooms.has(code))
      const room: Room = { game: newGame(code, mode, language, kids), devices: new Map(), touched: dice.now(), thinking: false, checks: new Set(), childNames: new Set(), owner }
      rooms.set(code, room)
      log(`room opened: mode=${mode} language=${language} kids=${kids}`)
      const device = addDevice(room, ask)
      room.game.host = device.id
      return seat(room, device)
    },

    // A TV may join at any time; a phone too, but its player cannot once the game is on.
    join(code: string, ask: string) {
      const room = rooms.get(code)
      if (!room) return 'gone' as const
      if (room.game.mode === 'table') return 'full' as const
      if (room.devices.size >= MAX_DEVICES) {
        // One that has no player and has long been gone gives its place up, but only when it is needed.
        const left = [...room.devices.values()].find((d) => !seated(room, d) && d.streams.size === 0 && dice.now() - d.seen > UNUSED)
        if (!left) return 'full' as const
        drop(room, left)
      }
      return seat(room, addDevice(room, ask))
    },

    // False when there is no such room for this key; the phone then says that the game is over.
    connect(code: string, key: string | undefined, res: Response): boolean {
      const found = find(code, key)
      if (!found) return false
      const { room, device } = found
      device.streams.add(res)
      const [oldest] = device.streams
      if (device.streams.size > MAX_STREAMS && oldest) {
        device.streams.delete(oldest)
        oldest.destroy()
      }
      res.on('error', () => {})
      res.on('close', () => {
        device.streams.delete(res)
        device.seen = room.touched = dice.now()
      })
      setOnline(room.game, device.id, true, dice)
      void changed(room)
      return true
    },

    async act(code: string, key: string | undefined, action: Action): Promise<Refusal | 'gone' | 'busy' | 'unchecked' | null> {
      const found = find(code, key)
      if (!found) return 'gone'
      const { room, device } = found
      if (action.type === 'start') {
        if (!open(room.owner)) return 'busy'
        // Somebody's name is still being read, and once the game is on they could not join.
        while (room.checks.size > 0) {
          await Promise.all(room.checks)
          // Lets whoever asked act on the answer first.
          await new Promise((next) => setImmediate(next))
        }
      }
      const text = textOf(action)
      if (text) {
        // Tried on a copy first, so a text that would do nothing costs no screening.
        const already = act(structuredClone(room.game), device.id, action, dice)
        if (already) return already
        const allowed = await screened(room, text, action.type)
        if (allowed === false) return 'blocked'
        // One shared phone has no clock to go on by, and no other screen the text would reach.
        if (allowed === null && room.game.mode === 'phones') return 'unchecked'
      }
      // Sent away, or the room ended, while a text was being screened.
      if (rooms.get(code) !== room || room.devices.get(device.id) !== device) return 'gone'
      const { kids } = room.game
      const refusal = act(room.game, device.id, action, dice)
      if (refusal) return refusal
      if (action.type === 'clear') for (const d of [...room.devices.values()]) if (!seated(room, d)) drop(room, d)
      void changed(room)
      if (action.type === 'kids' && action.on && !kids) void readNamesAgain(room)
      return null
    },

    size: () => rooms.size,

    stop() {
      clearInterval(clock)
      clearInterval(heart)
      for (const room of [...rooms.values()]) end(room)
    },
  }
}

export type Rooms = ReturnType<typeof createRooms>
