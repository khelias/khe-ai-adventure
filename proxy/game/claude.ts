import Anthropic from '@anthropic-ai/sdk'
import type { Game } from './engine.ts'
import { Spent, writtenJudge, type Judge } from './judge.ts'
import { judgePrompt, screenPrompt } from './prompts.ts'
import { MAX_TEXT } from './types.ts'

// The judge who is an AI (docs/decisions/0008). It is told the round, never the players' names.
// Anything that is not a whole answer is an error, and the rooms then ask the written judge.

export const JUDGE = 'claude-sonnet-5-6'
export const SCREEN = 'claude-haiku-5-5'
// The rooms wait 30 s for a judge and 10 s for a screening. A retry has to fit in, and for the
// judge the screening of its own words too.
const PATIENCE = { judge: 9000, screen: 4500 }
// Thinking counts too. The longest answers seen were 800 and 400.
const LONGEST = { judge: 2000, screen: 1000 }
const LONGEST_VERDICT = 500

export type Effort = 'low' | 'medium' | 'high'
export interface Asked { what: 'twist' | 'verdict' | 'screen'; model: string; ms: number; input: number; output: number; owner?: string; failed?: string; free?: boolean }
export interface ClaudeOptions {
  client?: Anthropic
  model?: string
  effort?: Effort
  // Told of every call, for the log, the spending limit and the comparison.
  onAsked?: (asked: Asked) => void
  // Asked before every call; false makes it a `Spent`.
  mayAsk?: (what: Asked['what'], owner?: string) => boolean
}

export const object = (properties: Record<string, unknown>) =>
  ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false })
const VERDICT = object({ saved: { type: 'boolean' }, text: { type: 'string' }, laugh: { type: 'integer', enum: [1, 2, 3] } })
const MADE_UP = object({ text: { type: 'string' } })
// Said in English first: without it the small model let through in Estonian what it stops in English.
const SCREENED = object({ english: { type: 'string' }, ok: { type: 'boolean' } })

const oneLine = (text: unknown, most: number) => {
  const line = typeof text === 'string' ? text.replace(/\s+/g, ' ').trim() : ''
  if (!line || line.length > most) throw new Error(`a text of ${line.length} characters`)
  return line
}

export function claudeJudge({ client = new Anthropic(), model = JUDGE, effort = 'medium', onAsked, mayAsk = () => true }: ClaudeOptions = {}): Judge {
  async function ask(what: Asked['what'], owner: string | undefined, system: string, told: unknown, schema: Record<string, unknown>): Promise<Record<string, unknown>> {
    if (!mayAsk(what, owner)) throw new Spent('the day is spent')
    const screens = what === 'screen'
    const began = Date.now()
    const report = (rest: Partial<Asked>) => onAsked?.({ what, model: screens ? SCREEN : model, ms: Date.now() - began, input: 0, output: 0, ...(owner ? { owner } : {}), ...rest })
    const answer = await client.messages.create({
      model: screens ? SCREEN : model,
      max_tokens: screens ? LONGEST.screen : LONGEST.judge,
      system,
      // JSON, so a player's text cannot pass for anything but a text.
      messages: [{ role: 'user', content: JSON.stringify(told) }],
      output_config: { effort: screens ? 'low' : effort, format: { type: 'json_schema', schema } },
    }, { timeout: screens ? PATIENCE.screen : PATIENCE.judge, maxRetries: 1 }).catch((err: unknown) => {
      // Not the provider's own words, which could quote a player.
      const status = err instanceof Anthropic.APIError ? (err.status as number | undefined) : undefined
      const failed = err instanceof Anthropic.APIError ? [err.constructor.name, status, err.requestID].filter(Boolean).join(' ') : 'no answer'
      // Turned away by the provider, it did no work.
      report({ failed, free: status !== undefined })
      throw new Error(failed)
    })
    // A text the small model will not even read is not one to show.
    const unfit = screens && answer.stop_reason === 'refusal'
    const failed = answer.stop_reason === 'end_turn' || unfit ? undefined : `stopped: ${answer.stop_reason}`
    report({ input: answer.usage.input_tokens, output: answer.usage.output_tokens, ...(failed ? { failed } : {}) })
    if (failed) throw new Error(failed)
    if (unfit) return { ok: false }
    const text = answer.content.findLast((block) => block.type === 'text')?.text
    // The parser's own message quotes the text, and what the players wrote stays out of the log.
    try { return JSON.parse(text ?? '') as Record<string, unknown> } catch { throw new Error('not JSON') }
  }

  const story = ({ language, round }: Game) => {
    const { predicament, plan } = round!
    const nothing = language === 'et' ? '(ei kirjutanud midagi)' : '(wrote nothing)'
    return language === 'et'
      ? { häda: predicament.et, plaan: plan || nothing }
      : { trouble: predicament.en, plan: plan || nothing }
  }

  async function screen(text: string, game: Game, owner: string | undefined, author: 'player' | 'judge') {
    const { ok } = await ask('screen', owner, screenPrompt(game.kids, author), { text }, SCREENED)
    return ok === true
  }

  return {
    allows: (text, game, owner) => screen(text, game, owner, 'player'),

    async twist(game, owner) {
      const { language, kids, round } = game
      const all = [...round!.twists]
      if (all.length === 1) return { by: all[0]![0], text: all[0]![1] }
      const system = judgePrompt('twist', language, round!.judge, kids)
      const et = language === 'et'
      if (all.length === 0) {
        const { text } = await ask('twist', owner, system, { ...story(game), [et ? 'vimkad' : 'twists']: [] }, MADE_UP)
        const made = oneLine(text, MAX_TEXT)
        if (!(await screen(made, game, owner, 'judge'))) throw new Error('its own twist was not allowed')
        return { by: null, text: made }
      }
      const { number } = await ask('twist', owner, system, {
        ...story(game),
        [et ? 'vimkad' : 'twists']: all.map(([, text], i) => ({ number: i + 1, text })),
      }, object({ number: { type: 'integer', enum: all.map((_, i) => i + 1) } }))
      const picked = all[Number(number) - 1]
      if (!picked) throw new Error('no such twist')
      return { by: picked[0], text: picked[1] }
    },

    async verdict(game, owner) {
      const { language, kids, round } = game
      // Nobody wrote anything: they are not saved, and an empty table costs nothing.
      if (!round!.plan && !round!.wayOut) return writtenJudge().verdict(game)
      const et = language === 'et'
      const { saved, text, laugh } = await ask('verdict', owner, judgePrompt('verdict', language, round!.judge, kids), {
        ...story(game),
        [et ? 'vimka' : 'twist']: round!.twist?.text ?? '',
        [et ? 'väljapääs' : 'wayOut']: round!.wayOut || (et ? '(ei kirjutanud midagi)' : '(wrote nothing)'),
      }, VERDICT)
      if (typeof saved !== 'boolean') throw new Error('no decision')
      const said = oneLine(text, LONGEST_VERDICT)
      // Players may talk the judge into saying what they could not write themselves.
      if (!(await screen(said, game, owner, 'judge'))) throw new Error('its own words were not allowed')
      return { saved, text: said, laugh: laugh === 3 ? 3 : laugh === 2 ? 2 : 1 }
    },
  }
}
