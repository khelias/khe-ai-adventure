// Lets a model judge the rounds in rounds.json, one call each, as the live game does.
//   node --env-file=<file with ANTHROPIC_API_KEY> proxy/eval/run.ts <model> <effort> <out.json>
import { readFileSync, writeFileSync } from 'node:fs'
import { claudeJudge, type Asked, type Effort } from '../game/claude.ts'
import type { Game } from '../game/engine.ts'
import { PREDICAMENTS } from '../game/predicaments.ts'
import type { JudgeId, Language } from '../game/types.ts'

interface Fixture { id: string; language: Language; kids: boolean; judge: JudgeId; predicament: string; plan: string; twists: string[]; picked: number; wayOut: string }

const [model, effort, out] = process.argv.slice(2)
if (!model || !effort || !out) throw new Error('run.ts <model> <effort> <out.json>')
const fixtures = JSON.parse(readFileSync(new URL('rounds.json', import.meta.url), 'utf8')) as Fixture[]
const asked: Asked[] = []
const judge = claudeJudge({ model, effort: effort as Effort, onAsked: (one) => asked.push(one) })
const answers: Record<string, unknown> = {}

const queue = [...fixtures]
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let f = queue.shift(); f; f = queue.shift()) {
    const twists = new Map(f.twists.map((text, i) => [`p${i + 1}`, text]))
    const round = { judge: f.judge, predicament: PREDICAMENTS.find((p) => p.id === f.predicament), plan: f.plan, twists, twist: { by: 'p1', text: f.twists[f.picked] }, wayOut: f.wayOut }
    const game = { language: f.language, kids: f.kids, round } as unknown as Game
    const twist = await judge.twist(game).then((t) => t.text, (e: unknown) => `FAILED ${String(e)}`)
    const verdict = await judge.verdict(game).catch((e: unknown) => ({ failed: String(e) }))
    answers[f.id] = { twist, verdict }
  }
}))

const sorted = Object.fromEntries(fixtures.map((f) => [f.id, answers[f.id]]))
writeFileSync(out, `${JSON.stringify({ model, effort, answers: sorted }, null, 1)}\n`)
for (const what of ['twist', 'verdict'] as const) {
  const ones = asked.filter((a) => a.what === what)
  const ms = ones.map((a) => a.ms).sort((a, b) => a - b)
  const mean = (key: 'input' | 'output') => Math.round(ones.reduce((sum, a) => sum + a[key], 0) / ones.length)
  console.log(model, effort, what, `n=${ones.length} median=${ms[Math.floor(ms.length / 2)]} ms slowest=${ms.at(-1)} ms in=${mean('input')} out=${mean('output')}`)
}
