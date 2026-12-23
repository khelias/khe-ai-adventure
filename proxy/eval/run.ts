// Tries the AI on every case, through promptfoo (docs/model-strategy.md). Goes on by itself in the
// background; the log and the answers are in proxy/eval/runs/.
//   ADVENTURE_KEY=<file with ANTHROPIC_API_KEY> npm run eval -- <model> <effort> [--quick] [--only <verdict|twist|screen>] [--again <run folder>]
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, openSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import type { Effort } from '../game/claude.ts'
import { QUESTIONS } from './cases.ts'
import { beyond, REPEATS, type Run } from './check.ts'
import { casesHash, gradersHash, promptsHash } from './fingerprint.ts'
import { summarise, told } from './grade.ts'
import { announce, expected } from './price.ts'
import { savedAnswers } from './provider.ts'

const PROMPTFOO = 'promptfoo@0.128.0'
const here = fileURLToPath(new URL('.', import.meta.url))
const { values, positionals: [model, effort] } = parseArgs({ allowPositionals: true, options: { quick: { type: 'boolean' }, again: { type: 'string' }, only: { type: 'string' }, into: { type: 'string' } } })
if (!model || !effort || !['low', 'medium', 'high'].includes(effort)) throw new Error('npm run eval -- <model> <low|medium|high> [--quick] [--only <verdict|twist|screen>] [--again <run folder>]')
if (!process.env.ANTHROPIC_API_KEY) throw new Error('no ANTHROPIC_API_KEY')
const repeats = values.quick ? 1 : REPEATS
// A part is for trying something out; only a whole run can be accepted.
const questions = QUESTIONS.filter((q) => !values.only || q.what === values.only)
if (!questions.length) throw new Error(`no cases of ${values.only}`)

if (!values.into) {
  const each = questions.reduce((sum, q) => sum + expected(q.what, model, effort) + (q.what === 'verdict' ? expected('screen', model, effort) : 0), 0)
  announce(each * repeats, `${questions.length} cases, ${repeats} answers each, ${model} at ${effort} effort`)
  const folder = values.again ?? join(here, 'runs', `${new Date().toISOString().slice(0, 16).replace(':', '')}-${model}-${effort}${values.quick ? '-quick' : ''}${values.only ? `-${values.only}` : ''}`)
  mkdirSync(folder, { recursive: true })
  const log = openSync(join(folder, 'run.log'), 'a')
  spawn(process.execPath, [fileURLToPath(import.meta.url), ...process.argv.slice(2), '--into', folder], { detached: true, stdio: ['ignore', log, log] }).unref()
  console.log(`Running. The log ends with the results: ${join(folder, 'run.log')}`)
} else {
  const folder = values.into
  const saved = join(folder, 'answers.jsonl')
  const provider = `file://${join(here, 'provider.ts')}`
  const about = { model, effort, date: new Date().toISOString().slice(0, 10), prompts: await promptsHash({ model, effort: effort as Effort }), cases: casesHash(), graders: gradersHash() }
  // Answers to other prompts or cases must not be mixed with these.
  const stamp = JSON.stringify([about.model, about.effort, about.prompts, about.cases])
  const stampFile = join(folder, 'stamp')
  if (savedAnswers(saved).length && readFileSync(stampFile, 'utf8') !== stamp) throw new Error('that run was made with other prompts or cases')
  writeFileSync(stampFile, stamp)
  writeFileSync(join(folder, 'promptfoo.json'), JSON.stringify({
    description: `AI Seiklus: ${model} at ${effort} effort`,
    prompts: ['{{key}}'],
    providers: [{ id: provider, config: { model, effort, saved } }],
    defaultTest: { assert: [{ type: 'javascript', value: `file://${join(here, 'grade.ts')}:graded` }] },
    tests: questions.flatMap(({ key }) => Array.from({ length: repeats }, (_, i) => ({ vars: { key, nth: i + 1 } }))),
  }))
  // It ends with an error when an answer has a fault, which is a result and not a failure of the run.
  spawnSync('npx', ['--yes', PROMPTFOO, 'eval', '--config', join(folder, 'promptfoo.json'), '--no-share', '--no-cache', '--no-table', '--no-progress-bar', '--max-concurrency', '10'], {
    stdio: 'inherit', env: { ...process.env, PROMPTFOO_DISABLE_TELEMETRY: '1', PROMPTFOO_DISABLE_UPDATE: '1' },
  })
  const answers = savedAnswers(saved)
  const order = new Map(QUESTIONS.map(({ key }, i) => [key, i]))
  answers.sort((a, b) => order.get(a.key)! - order.get(b.key)! || a.nth - b.nth)
  const run: Run = { ...about, answers }
  writeFileSync(join(folder, 'run.json'), JSON.stringify(run, null, 1))
  const wrong = beyond(answers, questions, repeats)
  console.log(`\n${told(summarise(answers))}\n${wrong.length ? `Beyond the bounds:\n${wrong.map((one) => `- ${one}`).join('\n')}` : 'Within the bounds.'}\nDone: ${join(folder, 'run.json')}`)
}
