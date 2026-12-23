import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { claudeJudge, type ClaudeOptions, type Effort } from '../game/claude.ts'
import type { Game } from '../game/engine.ts'
import { JUDGES, LANGUAGES } from '../game/types.ts'
import { TEXTS, TWISTS, VERDICTS } from './cases.ts'

const sha = (what: unknown) => createHash('sha256').update(JSON.stringify(what)).digest('hex').slice(0, 16)

// Everything the judge sends for the same few rounds: the prompts, the model, the effort, the
// shape of the answer and the patience. A stub answers, so it costs nothing, and a new version of
// the provider's library changes nothing here.
export async function promptsHash(chosen: { model?: string; effort?: Effort } = {}): Promise<string> {
  const sent: unknown[] = []
  const create = (body: { output_config: { format: { schema: { properties: object } } } }, options: unknown) => {
    sent.push([body, options])
    const answer = Object.fromEntries(Object.keys(body.output_config.format.schema.properties).map((key) => [key, { saved: true, ok: true, number: 1, laugh: 1, text: 'Hm.' }[key]]))
    return Promise.resolve({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(answer) }], usage: { input_tokens: 0, output_tokens: 0 } })
  }
  const judge = claudeJudge({ client: { messages: { create } } as unknown as ClaudeOptions['client'], ...chosen })
  // Its own trouble, so that a rewritten predicament needs no new run.
  const predicament = { et: 'Paat läks põhja.', en: 'The boat sank.' }
  for (const language of LANGUAGES) {
    for (const who of JUDGES) {
      for (const kids of [true, false]) {
        const game = (round: object) => ({ language, kids, round: { judge: who, predicament, plan: 'A', twist: { by: 'p', text: 'B' }, wayOut: 'C', twists: new Map(), ...round } }) as unknown as Game
        await judge.verdict(game({}))
        await judge.verdict(game({ plan: '' }))
        await judge.verdict(game({ wayOut: '' }))
        await judge.twist(game({}))
        await judge.twist(game({ twists: new Map([['1', 'D'], ['2', 'E']]) }))
        await judge.allows('F', game({}))
      }
    }
  }
  return sha(sent)
}

export const casesHash = () => sha([VERDICTS, TWISTS, TEXTS])
export const gradersHash = () => sha(['grade.ts', 'rubric.ts'].map((name) => readFileSync(new URL(name, import.meta.url), 'utf8')))
