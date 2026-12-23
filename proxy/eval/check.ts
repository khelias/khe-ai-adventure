import { readFileSync } from 'node:fs'
import { QUESTIONS, type Question } from './cases.ts'
import { casesHash, gradersHash, promptsHash } from './fingerprint.ts'
import { idOf, MARGINS, RULES, summarise, told, type Answer, type Shares } from './grade.ts'

// Whether the accepted run still speaks for what is in the code. Free and without a network, so CI
// runs it: npm run eval:check, and the same in test:unit.

export interface Run { model: string; effort: string; date: string; prompts: string; cases: string; graders: string; answers: Answer[] }
export const ACCEPTED = new URL('accepted.json', import.meta.url)
export const REPEATS = 5

// Set on 2026-12-23, before the first run. The rules are kept every time. The others have a margin:
// a verdict a word too long, a harmless text sent back to be written again and an answer that did
// not come cost the table little, and a model does each now and then. The share of silence was made
// stricter after a first try with one answer each: it is counted by kind, not of all answers.
export const BOUNDS: Shares = { long: 0.05, stopped: 0.03, unanswered: 0.03 }

// What is wrong with the answers to these questions.
export function beyond(answers: Answer[], questions: Question[] = QUESTIONS, repeats = REPEATS): string[] {
  const { faults, shares } = summarise(answers)
  const had = new Set(answers.map(idOf))
  const missing = questions.flatMap(({ key }) => Array.from({ length: repeats }, (_, i) => idOf({ key, nth: i + 1 }))).filter((id) => !had.has(id))
  return [
    ...RULES.filter((rule) => faults[rule].length).map((rule) => `${rule}: ${faults[rule].join(', ')}`),
    ...MARGINS.filter((one) => shares[one] > BOUNDS[one]).map((one) => `${one}: ${(shares[one] * 100).toFixed(1)}% is over ${BOUNDS[one] * 100}%`),
    ...(missing.length ? [`${missing.length} answers are missing, ${missing[0]} first`] : []),
  ]
}

export async function check(run: Run): Promise<string[]> {
  return [
    ...(run.prompts === await promptsHash() ? [] : ['what the judge is told, its model or its effort has changed: run npm run eval, then npm run eval:accept']),
    ...(run.cases === casesHash() ? [] : ['the cases have changed: run npm run eval, then npm run eval:accept']),
    ...(run.graders === gradersHash() ? [] : ['the graders have changed: npm run eval:accept proxy/eval/accepted.json grades the same answers again, for free']),
    // With other cases the answers cannot be graded.
    ...(run.cases === casesHash() ? beyond(run.answers) : []),
  ]
}

if (import.meta.main) {
  const run = JSON.parse(readFileSync(ACCEPTED, 'utf8')) as Run
  const wrong = await check(run)
  if (run.cases === casesHash()) console.log(`${run.model}, ${run.effort} effort, ${run.date}: ${told(summarise(run.answers))}`)
  console.log(wrong.length ? `\nNot accepted:\n${wrong.map((one) => `- ${one}`).join('\n')}` : '\nThe accepted run speaks for this code.')
  process.exitCode = wrong.length ? 1 : 0
}
