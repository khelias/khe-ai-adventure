import { PREDICAMENTS } from './predicaments.ts'
import {
  COLORS, JUDGES, MAX_NAME, MAX_PLAYERS, MAX_TEXT, MIN_PLAYERS,
  type Action, type Color, type JudgeId, type Language, type Mode, type Phase, type Predicament,
  type Refusal, type RoomView, type Verdict,
} from './types.ts'

const SECOND = 1000
// How long a phase lasts when everyone has a phone. A phase that only waits for a tap goes on by
// itself too, so a rescuer who has left never holds the table.
const LASTS: Partial<Record<Phase, number>> = {
  trouble: 90 * SECOND,
  write: 90 * SECOND,
  answer: 60 * SECOND,
  reveal: 60 * SECOND,
  verdict: 180 * SECOND,
}
// The phones send what is typed when their clock reaches zero; the server closes a little later.
export const GRACE = 3 * SECOND

interface Player {
  id: string
  device: string
  name: string
  color: Color
  score: number
}

interface Round {
  number: number
  judge: JudgeId
  rescuer: string
  predicament: Predicament
  plan: string | null
  twists: Map<string, string>
  twist: { text: string; by: string | null } | null
  wayOut: string | null
  bets: Map<string, boolean>
  // Who is rewriting what they have already sent.
  changing: Set<string>
  verdict: Verdict | null
  gained: Map<string, number>
}

export interface Game {
  code: string
  mode: Mode
  language: Language
  kids: boolean
  phase: Phase
  // When the phase closes by itself.
  until: number | null
  players: Player[]
  order: string[]
  round: Round | null
  used: Set<string>
  lastJudges: JudgeId[]
  best: { text: string; by: string; laugh: number } | null
  // Devices with an open connection.
  online: Set<string>
  // Devices that chose to leave a game that is on.
  left: Set<string>
  // The device that started the room.
  host: string | null
  nextId: number
}

export interface Dice { random: () => number; now: () => number }

export function newGame(code: string, mode: Mode, language: Language, kids: boolean): Game {
  return {
    code, mode, language, kids, phase: 'lobby', until: null, players: [], order: [], round: null,
    used: new Set(), lastJudges: [], best: null, online: new Set(), left: new Set(), host: null, nextId: 1,
  }
}

const pick = <T>(from: readonly T[], dice: Dice): T => from[Math.floor(dice.random() * from.length)]!

function shuffle<T>(list: readonly T[], dice: Dice): T[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(dice.random() * (i + 1))
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}

const lasts = (game: Game) => (game.mode === 'phones' ? LASTS[game.phase] : undefined) ?? null

function enter(game: Game, phase: Phase, dice: Dice) {
  game.phase = phase
  game.round?.changing.clear()
  const length = lasts(game)
  game.until = length === null ? null : dice.now() + length
}

function startRound(game: Game, dice: Dice) {
  const number = (game.round?.number ?? 0) + 1
  const lastKind = game.round?.predicament.kind
  // A long evening can use every predicament; then they start over.
  if (PREDICAMENTS.every((p) => game.used.has(p.id))) game.used.clear()
  const fresh = PREDICAMENTS.filter((p) => !game.used.has(p.id))
  const other = fresh.filter((p) => p.kind !== lastKind)
  const predicament = pick(other.length ? other : fresh, dice)
  game.used.add(predicament.id)
  // Every judge has sat before one comes back, and never twice in a row.
  if (game.lastJudges.length >= JUDGES.length) game.lastJudges = game.lastJudges.slice(-1)
  const judge = pick(JUDGES.filter((j) => !game.lastJudges.includes(j)), dice)
  game.lastJudges.push(judge)
  game.round = {
    number, judge, predicament, rescuer: game.order[number - 1]!, plan: null, twists: new Map(),
    twist: null, wayOut: null, bets: new Map(), changing: new Set(), verdict: null, gained: new Map(),
  }
  enter(game, 'trouble', dice)
}

function hasDone(game: Game, player: Player): boolean {
  const { round, phase } = game
  if (!round || round.changing.has(player.id)) return false
  const rescues = player.id === round.rescuer
  if (phase === 'write') return rescues ? round.plan !== null : round.twists.has(player.id)
  if (phase === 'answer') return rescues ? round.wayOut !== null : round.bets.has(player.id)
  return false
}

const isHere = (game: Game, p: Player) => game.online.has(p.device) && !game.left.has(p.device)

// The rescuer is waited for even when away, since a phone may lock while they think and a round
// without a plan is spoiled, but not when they chose to leave. The phase's clock bounds the wait.
const isWaitedFor = (game: Game, p: Player) =>
  !hasDone(game, p) && (isHere(game, p) || (p.id === game.round?.rescuer && !game.left.has(p.device)))

// Moves on when nobody is waited for any more, if there is anybody here to go on.
function settle(game: Game, dice: Dice) {
  if (game.mode !== 'phones' || (game.phase !== 'write' && game.phase !== 'answer')) return
  if (game.players.some((p) => isHere(game, p)) && !game.players.some((p) => isWaitedFor(game, p))) close(game, dice)
}

// Ends the phase with what there is.
function close(game: Game, dice: Dice) {
  const round = game.round!
  switch (game.phase) {
    case 'trouble': return enter(game, 'write', dice)
    case 'write':
      round.plan ??= ''
      return enter(game, game.mode === 'phones' ? 'picking' : 'twist', dice)
    case 'twist': return enter(game, 'answer', dice)
    case 'answer':
      round.wayOut ??= ''
      return enter(game, game.mode === 'phones' ? 'reveal' : 'bet', dice)
    case 'bet':
    case 'reveal': return enter(game, 'judging', dice)
    case 'verdict':
      if (round.number < game.order.length) return startRound(game, dice)
      return enter(game, 'end', dice)
  }
}

// Called on a timer.
export function tick(game: Game, dice: Dice): boolean {
  if (game.until === null || dice.now() < game.until + GRACE) return false
  close(game, dice)
  return true
}

export function setOnline(game: Game, device: string, online: boolean, dice: Dice) {
  if (online) {
    game.online.add(device)
    game.left.delete(device)
  } else game.online.delete(device)
  settle(game, dice)
}

// One line, no control characters: a name or a text is shown on everybody's screen.
const clean = (text: string) => text.replace(/[\p{Cc}\p{Cf}\s]+/gu, ' ').trim()

const unfit = (text: string, max: number): Refusal | null => (!text ? 'empty' : [...text].length > max ? 'long' : null)

function checkName(game: Game, name: string, self?: string): Refusal | null {
  const same = (p: Player) => p.id !== self && p.name.toLowerCase() === name.toLowerCase()
  return unfit(name, MAX_NAME) ?? (game.players.some(same) ? 'taken' : null)
}

// Who moves the table on. The rescuer sets the pace, unless they have gone; a verdict anyone.
function mayGoOn(game: Game, device: string): boolean {
  const { round, phase } = game
  if (!round || !game.players.some((p) => p.device === device)) return false
  if (phase === 'verdict') return true
  if (phase === 'bet') return round.bets.size === game.players.length - 1
  if (phase !== 'trouble' && phase !== 'reveal') return false
  const rescuer = game.players.find((p) => p.id === round.rescuer)
  return !rescuer || rescuer.device === device || !isHere(game, rescuer)
}

// The text an action would put on somebody's screen, for the screening call before it is applied.
export function textOf(action: Action): string | null {
  if (action.type === 'join' || action.type === 'rename') return clean(action.name)
  if (action.type === 'write' || action.type === 'twist') return clean(action.text)
  return null
}

export function act(game: Game, device: string, action: Action, dice: Dice): Refusal | null {
  const owns = (id: string) => game.players.some((p) => p.id === id && p.device === device)
  const plays = game.players.some((p) => p.device === device)
  const { round } = game
  const lobby = game.phase === 'lobby'
  // Whoever does something has not left, whatever another tab on the same seat said.
  if (action.type !== 'leave') game.left.delete(device)

  switch (action.type) {
    case 'join': {
      // The same phone asking again, because the answer to the first time was lost on the way.
      const name = clean(action.name)
      if (game.players.some((p) => p.device === device && p.name === name)) return null
      if (!lobby) return 'started'
      if (game.players.length >= MAX_PLAYERS) return 'full'
      const wrong = checkName(game, name)
      if (wrong) return wrong
      const color = COLORS.find((c) => !game.players.some((p) => p.color === c))!
      game.players.push({ id: `p${game.nextId++}`, device, name, color, score: 0 })
      return null
    }
    case 'rename': {
      if (!lobby) return 'started'
      if (!owns(action.player)) return 'notYours'
      const name = clean(action.name)
      const wrong = checkName(game, name, action.player)
      if (wrong) return wrong
      game.players.find((p) => p.id === action.player)!.name = name
      return null
    }
    case 'leave': {
      // The place stays in a game that is on; the table only stops waiting for its player.
      if (!lobby) {
        if (!owns(action.player)) return 'started'
        game.left.add(device)
        settle(game, dice)
        return null
      }
      // Anyone at the table may clear the place of somebody who has gone home; who started the
      // room, any place.
      const left = game.players.some((p) => p.id === action.player && !isHere(game, p))
      if (!owns(action.player) && !(plays && left) && device !== game.host) return 'notYours'
      game.players = game.players.filter((p) => p.id !== action.player)
      return null
    }
    case 'kids':
      if (!lobby) return 'started'
      if (!plays && device !== game.host) return 'notYours'
      game.kids = action.on
      return null
    case 'start': {
      if (!lobby) return 'late'
      if (!plays) return 'notYours'
      if (game.players.length < MIN_PLAYERS) return 'few'
      const once = shuffle(game.players.map((p) => p.id), dice)
      // Three rounds are over too soon, so three players go round twice.
      game.order = game.players.length === MIN_PLAYERS ? [...once, ...once] : once
      startRound(game, dice)
      return null
    }
    case 'next': {
      if (!round || action.round !== round.number || action.phase !== game.phase) return 'late'
      if (!mayGoOn(game, device)) return 'notYours'
      close(game, dice)
      return null
    }
    case 'write': {
      if (!round || action.round !== round.number || action.phase !== game.phase) return 'late'
      if (!owns(action.player)) return 'notYours'
      const text = clean(action.text)
      const wrong = unfit(text, MAX_TEXT)
      if (wrong) return wrong
      const rescues = action.player === round.rescuer
      if (game.phase === 'write' && rescues) round.plan = text
      else if (game.phase === 'write' && game.mode === 'phones') round.twists.set(action.player, text)
      else if (game.phase === 'answer' && rescues) round.wayOut = text
      else return 'late'
      round.changing.delete(action.player)
      if (game.mode === 'table') close(game, dice)
      else settle(game, dice)
      return null
    }
    case 'change': {
      if (!round || action.round !== round.number || action.phase !== game.phase) return 'late'
      if (!owns(action.player)) return 'notYours'
      if (game.mode === 'phones' && (game.phase === 'write' || game.phase === 'answer')) round.changing.add(action.player)
      return null
    }
    case 'twist': {
      if (!round || action.round !== round.number || game.phase !== 'twist') return 'late'
      if (!plays) return 'notYours'
      const text = clean(action.text)
      const wrong = unfit(text, MAX_TEXT)
      if (wrong) return wrong
      if (action.by === round.rescuer || !game.players.some((p) => p.id === action.by)) return 'bad'
      round.twist = { text, by: action.by }
      close(game, dice)
      return null
    }
    case 'bet': {
      const open = game.mode === 'phones' ? 'answer' : 'bet'
      if (!round || action.round !== round.number || game.phase !== open) return 'late'
      if (!owns(action.player)) return 'notYours'
      if (action.player === round.rescuer) return 'bad'
      round.bets.set(action.player, action.saved)
      round.changing.delete(action.player)
      settle(game, dice)
      return null
    }
    case 'clear':
      return plays ? null : 'notYours'
    case 'again':
      if (game.phase !== 'end') return 'late'
      if (!plays) return 'notYours'
      for (const p of game.players) p.score = 0
      game.round = null
      game.best = null
      enter(game, 'lobby', dice)
      return null
  }
}

// What the judge chose. `by` is null when nobody wrote a twist and the judge made one up.
export function putTwist(game: Game, twist: { text: string; by: string | null }, dice: Dice) {
  if (game.phase !== 'picking') return
  game.round!.twist = twist
  enter(game, 'answer', dice)
}

export function putVerdict(game: Game, verdict: Verdict, dice: Dice) {
  if (game.phase !== 'judging') return
  const round = game.round!
  round.verdict = verdict
  const give = (id: string, points: number) => round.gained.set(id, (round.gained.get(id) ?? 0) + points)
  if (verdict.saved) give(round.rescuer, 2)
  if (round.twist?.by) give(round.twist.by, 1)
  for (const [id, saved] of round.bets) if (saved === verdict.saved) give(id, 1)
  for (const p of game.players) p.score += round.gained.get(p.id) ?? 0
  if (round.twist?.by && verdict.laugh > (game.best?.laugh ?? 0)) {
    game.best = { text: round.twist.text, by: round.twist.by, laugh: verdict.laugh }
  }
  enter(game, 'verdict', dice)
}

// What everyone may see in a phase. A new phase shows nothing until it says so here.
const SHOWS: Record<Phase, readonly ('plan' | 'outcome')[]> = {
  lobby: [], trouble: [], write: [], picking: [],
  twist: ['plan'], answer: ['plan'],
  bet: ['plan', 'outcome'], reveal: ['plan', 'outcome'], judging: ['plan', 'outcome'], verdict: ['plan', 'outcome'], end: ['plan', 'outcome'],
}

// What one device may know. Everything secret is left out here, not hidden by the browser.
export function viewFor(game: Game, device: string, dice: Dice): RoomView {
  const { round, phase } = game
  const shows = SHOWS[phase]
  return {
    code: game.code,
    mode: game.mode,
    language: game.language,
    kids: game.kids,
    phase,
    left: game.until === null ? null : Math.max(0, game.until - dice.now()),
    lasts: lasts(game),
    players: game.players.map((p) => ({
      id: p.id, name: p.name, color: p.color, score: p.score, done: hasDone(game, p), away: !isHere(game, p), waitedFor: isWaitedFor(game, p),
    })),
    round: round && {
      number: round.number,
      total: game.order.length,
      judge: round.judge,
      rescuer: round.rescuer,
      predicament: { id: round.predicament.id, scene: round.predicament.scene, text: round.predicament[game.language] },
      plan: shows.includes('plan') ? round.plan : null,
      twist: round.twist,
      wayOut: shows.includes('outcome') ? round.wayOut : null,
      bets: shows.includes('outcome') ? Object.fromEntries(round.bets) : null,
      verdict: round.verdict,
      gained: round.verdict && Object.fromEntries(round.gained),
    },
    best: phase === 'end' && game.best ? { text: game.best.text, by: game.best.by } : null,
    watching: [...game.online].filter((d) => !game.players.some((p) => p.device === d)).length,
    host: device === game.host,
    mayGoOn: mayGoOn(game, device),
    mine: game.players.filter((p) => p.device === device).map((p) => {
      const rescues = p.id === round?.rescuer
      let text: string | null = null
      if (phase === 'write') text = (rescues ? round?.plan : round?.twists.get(p.id)) ?? null
      if (phase === 'answer' && rescues) text = round?.wayOut ?? null
      return { id: p.id, text, bet: round?.bets.get(p.id) ?? null }
    }),
  }
}
