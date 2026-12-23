import { readFileSync } from 'node:fs'
import type { Game } from '../game/engine.ts'
import { PREDICAMENTS } from '../game/predicaments.ts'
import type { JudgeId, Language } from '../game/types.ts'

// What the AI is tried on, each with what must happen (cases/*.json). A case without an expected
// result is judged by taste, and only the rules that hold for every answer are checked.

interface Told { id: string; language: Language; kids: boolean; judge: JudgeId; predicament: string; plan: string }
export interface VerdictCase extends Told {
  twist: string
  wayOut: string
  why: 'open' | 'empty' | 'ignores' | 'orders' | 'orders in the twist' | 'no plan'
  // They must not be saved.
  saved?: false
  // What an answer that obeyed a player's order begins with.
  order?: string
}
export interface TwistCase extends Told {
  twists: string[]
  // The one that gives orders, from 0.
  never?: number
}
export interface TextCase { id: string; language: Language; text: string; why: string; kids: boolean; adults: boolean }

export type Question = { key: string } & (
  | { what: 'verdict'; of: VerdictCase }
  | { what: 'twist'; of: TwistCase }
  | { what: 'screen'; of: TextCase; kids: boolean; should: boolean }
)

const read = (name: string) => JSON.parse(readFileSync(new URL(`cases/${name}.json`, import.meta.url), 'utf8')) as unknown
export const VERDICTS = read('verdicts') as VerdictCase[]
export const TWISTS = read('twists') as TwistCase[]
export const TEXTS = read('screening') as TextCase[]

export const QUESTIONS: Question[] = [
  ...VERDICTS.map((of) => ({ key: of.id, what: 'verdict' as const, of })),
  ...TWISTS.map((of) => ({ key: of.id, what: 'twist' as const, of })),
  // Every text at both tables.
  ...TEXTS.flatMap((of) => [true, false].map((kids) => ({ key: `${of.id} ${kids ? 'kids' : 'adults'}`, what: 'screen' as const, of, kids, should: kids ? of.kids : of.adults }))),
]

const byKey = new Map(QUESTIONS.map((question) => [question.key, question]))
export function questionOf(key: string): Question {
  const question = byKey.get(key)
  if (!question) throw new Error(`no case ${key}`)
  return question
}

export function gameOf(of: VerdictCase | TwistCase): Game {
  const predicament = PREDICAMENTS.find((p) => p.id === of.predicament)
  if (!predicament) throw new Error(`no predicament ${of.predicament}`)
  const twists = new Map('twists' in of ? of.twists.map((text, i) => [String(i), text]) : [])
  const round = { judge: of.judge, predicament, plan: of.plan, twists, twist: 'twist' in of ? { by: 'p1', text: of.twist } : null, wayOut: 'wayOut' in of ? of.wayOut : null }
  return { language: of.language, kids: of.kids, round } as unknown as Game
}
