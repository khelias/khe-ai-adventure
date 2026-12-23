import Anthropic from '@anthropic-ai/sdk'
import { appendFileSync, existsSync, readFileSync } from 'node:fs'
import { claudeJudge, SCREEN, type Asked, type Effort } from '../game/claude.ts'
import type { Game } from '../game/engine.ts'
import { Spent } from '../game/judge.ts'
import { costOf } from '../game/spending.ts'
import { gameOf, questionOf, type Question } from './cases.ts'
import { idOf, type Answer } from './grade.ts'
import { MOST } from './price.ts'

// How promptfoo asks: through the game's own judge, so what is tried is what the players get.
// Every answer is saved as it comes, and a run that is started again asks only for the rest.

interface Context { vars: { key: string; nth: number } }
interface Config { model: string; effort: Effort; saved: string }

// The provider or the network was down, which says nothing about the judge. A timeout does: the
// table would not have waited either.
const DOWN = /^(APIConnectionError|RateLimitError|InternalServerError|no answer)/

// The last answer to each question; those lost to an outage are asked again.
export function savedAnswers(path: string): Answer[] {
  const lines = existsSync(path) ? readFileSync(path, 'utf8').split('\n').filter(Boolean) : []
  const last = new Map(lines.map((line) => JSON.parse(line) as Answer).map((one) => [idOf(one), one]))
  return [...last.values()].filter((one) => !DOWN.test(one.failed ?? ''))
}

export default class JudgeProvider {
  config: Config
  client = new Anthropic()
  had: Map<string, Answer>
  dollars: number

  constructor({ config }: { config: Config }) {
    this.config = config
    const before = savedAnswers(config.saved)
    this.had = new Map(before.map((one) => [idOf(one), one]))
    this.dollars = before.reduce((sum, one) => sum + one.dollars, 0)
  }

  id() { return `${this.config.model} ${this.config.effort}, screened by ${SCREEN}` }

  async callApi(_prompt: string, { vars: { key, nth } }: Context) {
    const answer = this.had.get(idOf({ key, nth })) ?? await this.ask(questionOf(key), Number(nth))
    return { output: JSON.stringify(answer), cost: answer.dollars }
  }

  async ask(question: Question, nth: number): Promise<Answer> {
    const asked: Asked[] = []
    const judge = claudeJudge({
      client: this.client, model: this.config.model, effort: this.config.effort,
      onAsked: (one) => { asked.push(one); this.dollars += costOf(one) },
      mayAsk: () => this.dollars < MOST,
    })
    const began = Date.now()
    const said: Pick<Answer, 'verdict' | 'twist' | 'ok' | 'failed'> = await (async () => {
      if (question.what === 'verdict') return { verdict: await judge.verdict(gameOf(question.of)) }
      if (question.what === 'screen') return { ok: await judge.allows(question.of.text, { kids: question.kids } as Game) }
      const { by, text } = await judge.twist(gameOf(question.of))
      return { twist: { by: by === null ? null : Number(by), text } }
    })().catch((err: unknown) => {
      // No fault of the judge: the run has cost what it may.
      if (err instanceof Spent) throw err
      return { failed: err instanceof Error ? err.message : 'unknown' }
    })
    const answer = { key: question.key, nth, ...said, ms: Date.now() - began, dollars: Number(asked.reduce((sum, one) => sum + costOf(one), 0).toFixed(6)) }
    appendFileSync(this.config.saved, `${JSON.stringify(answer)}\n`)
    return answer
  }
}
