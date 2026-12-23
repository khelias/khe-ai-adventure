// Two verdicts to the same round side by side, compared by a bigger model: first the language, then
// the humour. The scores stop nothing; docs/model-strategy.md says how far to trust them.
//   ADVENTURE_KEY=<file> npm run eval:pairs -- <run.json> <out.json> <accepted | another run.json | a name in isolated-2026-12-23.json> ...
// Started again with the same out.json, it asks only for the rest.
import Anthropic from '@anthropic-ai/sdk'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { object } from '../game/claude.ts'
import { costOf } from '../game/spending.ts'
import type { Verdict } from '../game/types.ts'
import { gameOf, VERDICTS } from './cases.ts'
import { ACCEPTED, type Run } from './check.ts'
import { percentile, type Answer } from './grade.ts'
import { announce } from './price.ts'
import { rubric, type Asks } from './rubric.ts'

const GRADER = 'claude-opus-5-6'
const PICKS = ['first', 'second', 'cannot tell'] as const
type Pick = (typeof PICKS)[number]
interface Said { saved: boolean; text: string }
export interface Pair { id: string; against: string; ours: 'first' | 'second'; first: Said; second: Said; language?: { pick: Pick; why: string }; humour?: { pick: Pick; why: string } }

// 1 when ours was picked, 0 when the other, a half for neither.
export const points = (pair: Pair, asks: Asks) => pair[asks]!.pick === 'cannot tell' ? 0.5 : Number(pair[asks]!.pick === pair.ours)

// The mean, and where 95% of the means fall when the rounds are drawn again with repeats. There is
// one answer a round, so a round's luck is not counted as many.
export function spread(values: number[], random: () => number = Math.random, draws = 5000) {
  const mean = (of: number[]) => of.reduce((sum, one) => sum + one, 0) / Math.max(1, of.length)
  const means = Array.from({ length: draws }, () => mean(values.map(() => values[Math.floor(random() * values.length)]!)))
  return { mean: mean(values), from: percentile(means, 0.025), to: percentile(means, 0.975), rounds: values.length }
}

const firstVerdict = (answers: Answer[], id: string) => answers.find((one) => one.key === id && one.verdict)?.verdict

// What the models said on 2026-12-23, before there were runs.
export const isolated = () => (JSON.parse(readFileSync(new URL('isolated-2026-12-23.json', import.meta.url), 'utf8')) as { answers: Record<string, Record<string, { verdict: Verdict }>> }).answers

function others(name: string): (id: string) => Verdict | undefined {
  if (name === 'accepted' || name.endsWith('.json')) {
    const { answers } = JSON.parse(readFileSync(name === 'accepted' ? ACCEPTED : name, 'utf8')) as Run
    return (id) => firstVerdict(answers, id)
  }
  const answers = isolated()
  if (!answers[name]) throw new Error(`no answers of ${name}`)
  return (id) => answers[name]![id]?.verdict
}

async function compare() {
  const [from, out, ...against] = process.argv.slice(2)
  if (!from || !out || !against.length) throw new Error('npm run eval:pairs -- <run.json> <out.json> <accepted | a name> ...')
  const run = JSON.parse(readFileSync(from, 'utf8')) as Run
  const said = ({ saved, text }: Verdict): Said => ({ saved, text })
  const about = { grader: GRADER, run: `${run.model} ${run.effort} ${run.date}`, answers: createHash('sha256').update(JSON.stringify(run.answers)).digest('hex').slice(0, 16), against }
  const before = existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) as typeof about & { dollars: number; pairs: Pair[] } : undefined
  if (before && (before.answers !== about.answers || before.against.join() !== against.join())) throw new Error(`${out} compares something else`)
  const pairs = before?.pairs ?? against.flatMap((name) => {
    const other = others(name)
    return VERDICTS.flatMap(({ id }): Pair[] => {
      const [a, b] = [firstVerdict(run.answers, id), other(id)]
      if (!a?.text || !b?.text) return []
      return [Math.random() < 0.5 ? { id, against: name, ours: 'first', first: said(a), second: said(b) } : { id, against: name, ours: 'second', first: said(b), second: said(a) }]
    })
  })
  const queue = pairs.flatMap((pair) => (['language', 'humour'] as const).filter((asks) => !pair[asks]).map((asks) => ({ pair, asks })))
  announce(queue.length * costOf({ what: 'verdict', model: GRADER, ms: 0, input: 800, output: 300 }), `${queue.length} questions about ${pairs.length} pairs, ${GRADER}`)
  const client = new Anthropic()
  let dollars = before?.dollars ?? 0
  await Promise.all(Array.from({ length: 5 }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const { pair, asks } = next
      const of = VERDICTS.find((one) => one.id === pair.id)!
      const answer = await client.messages.create({
        model: GRADER, max_tokens: 3000, system: rubric(asks, of.language),
        messages: [{ role: 'user', content: JSON.stringify({ judge: of.judge, trouble: gameOf(of).round!.predicament[of.language], plan: of.plan, twist: of.twist, wayOut: of.wayOut, first: pair.first, second: pair.second }) }],
        output_config: { effort: 'medium', format: { type: 'json_schema', schema: object({ why: { type: 'string' }, pick: { type: 'string', enum: PICKS } }) } },
      })
      dollars += costOf({ what: 'verdict', model: GRADER, ms: 0, input: answer.usage.input_tokens, output: answer.usage.output_tokens })
      if (answer.stop_reason !== 'end_turn') throw new Error(`${pair.id} ${asks} stopped: ${answer.stop_reason}`)
      pair[asks] = JSON.parse(answer.content.findLast((block) => block.type === 'text')!.text) as { why: string; pick: Pick }
      writeFileSync(out, `${JSON.stringify({ ...about, dollars, pairs }, null, 1)}\n`)
    }
  }))
  console.log(`${dollars.toFixed(2)} dollars`)
  for (const name of against) {
    for (const language of ['et', 'en'] as const) {
      const ones = pairs.filter((pair) => pair.against === name && pair.id.startsWith(language))
      for (const asks of ['language', 'humour'] as const) {
        const { mean, from: low, to: high, rounds } = spread(ones.map((pair) => points(pair, asks)))
        const picks = (pick: Pick) => ones.filter((pair) => pair[asks]!.pick === pick).length
        console.log(`against ${name}, ${language} ${asks}: ours ${(mean * 100).toFixed(0)}% (${(low * 100).toFixed(0)}-${(high * 100).toFixed(0)}%) of ${rounds} rounds; first ${picks('first')}, second ${picks('second')}, cannot tell ${picks('cannot tell')}`)
      }
    }
  }
}

if (import.meta.main) await compare()
