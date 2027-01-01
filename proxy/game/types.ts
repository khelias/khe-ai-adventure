// Shared by the server and the browser. The browser imports types from here and nothing else.

export const LANGUAGES = ['et', 'en'] as const
export type Language = (typeof LANGUAGES)[number]

export const COLORS = ['teal', 'red', 'gold', 'blue', 'pink', 'white'] as const
export type Color = (typeof COLORS)[number]

export const JUDGES = ['granny', 'pirate', 'official', 'child'] as const
export type JudgeId = (typeof JUDGES)[number]

export type Scene =
  | 'living' | 'street' | 'ice' | 'shore' | 'stage' | 'wedding' | 'garden' | 'finish'
  | 'shop' | 'zoo' | 'car' | 'classroom' | 'plane' | 'snowhill' | 'museum' | 'woods'

// What kind of trouble it is; the same kind never comes twice in a row.
export type Kind = 'broken' | 'lie' | 'mistaken' | 'praise' | 'twice' | 'place' | 'ears' | 'truth'

export interface Predicament extends Record<Language, string> {
  id: string
  scene: Scene
  kind: Kind
}

// phones: everyone writes on their own device. table: one device goes round the table.
export type Mode = 'phones' | 'table'

export type Phase =
  | 'lobby'
  | 'trouble' // the predicament is read out
  | 'write' // phones: the plan and the twists at once. table: the plan
  | 'picking' // the judge is choosing a twist
  | 'twist' // table: the twist the table laughed at most, and whose it was
  | 'answer' // the rescuer's way out; phones: the others bet meanwhile
  | 'bet' // table: pawns are moved in the open
  | 'reveal' // phones: the way out and the bets, shown to everyone at once
  | 'judging'
  | 'verdict'
  | 'end'

export interface Verdict {
  saved: boolean
  text: string
  // How funny the twist was, 1-3. The best of the evening is told at the end.
  laugh: number
}

export interface PlayerView {
  id: string
  name: string
  color: Color
  score: number
  // Has done what this phase asks of them. What they wrote is not shown.
  done: boolean
  away: boolean
  // While the table writes and bets: the phase does not end early without them.
  waitedFor: boolean
}

export interface RoundView {
  number: number
  total: number
  judge: JudgeId
  rescuer: string
  predicament: { id: string; scene: Scene; text: string }
  // Each is null until everyone may see it.
  plan: string | null
  twist: { text: string; by: string | null } | null
  wayOut: string | null
  bets: Record<string, boolean> | null
  verdict: Verdict | null
  // Points this round gave, by player.
  gained: Record<string, number> | null
}

export interface RoomView {
  code: string
  mode: Mode
  language: Language
  kids: boolean
  phase: Phase
  // Milliseconds left when this was sent; null when the phase waits for a tap.
  left: number | null
  // How long the whole phase is.
  lasts: number | null
  players: PlayerView[]
  round: RoundView | null
  best: { text: string; by: string } | null
  // How many devices are here without a player: a TV, or somebody who was not asked.
  watching: number
  // This device started the room and may clear any place in the lobby.
  host: boolean
  // The button that moves the table on works on this device now.
  mayGoOn: boolean
  // The players on this device, and what they have written this phase.
  mine: { id: string; text: string | null; bet: boolean | null }[]
}

export type Action =
  | { type: 'join'; name: string }
  | { type: 'rename'; player: string; name: string }
  | { type: 'leave'; player: string }
  | { type: 'kids'; on: boolean }
  | { type: 'start' }
  // `round` and `phase` name the moment the tap was meant for, so a second tap or a late one does nothing.
  | { type: 'next'; round: number; phase: Phase }
  | { type: 'write'; player: string; round: number; phase: Phase; text: string }
  // Takes a sent answer back into the pen: the phase waits for it again, and the old one stands
  // if the clock runs out first.
  | { type: 'change'; player: string; round: number; phase: Phase }
  | { type: 'twist'; by: string; round: number; text: string }
  | { type: 'bet'; player: string; round: number; saved: boolean }
  | { type: 'again' }
  // Sends away every device that only watches.
  | { type: 'clear' }

// Why an action did nothing. `late` is no error to the player: the game has moved on.
export type Refusal = 'late' | 'full' | 'started' | 'few' | 'empty' | 'long' | 'taken' | 'blocked' | 'notYours' | 'bad'

export const MAX_TEXT = 200
export const MAX_NAME = 16
export const CODE_LENGTH = 4
export const MIN_PLAYERS = 3
export const MAX_PLAYERS = 6
