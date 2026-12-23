import assert from 'node:assert/strict'
import { test } from 'node:test'
import { claudeJudge, type Asked, type ClaudeOptions } from '../../proxy/game/claude.ts'
import type { Game } from '../../proxy/game/engine.ts'
import { Spent } from '../../proxy/game/judge.ts'
import { PREDICAMENTS } from '../../proxy/game/predicaments.ts'
import { costOf, createSpending } from '../../proxy/game/spending.ts'

interface Sent { model: string; system: string; messages: { content: string }[] }

// Answers in turn; a string is what the model wrote, an error is thrown.
function judgeWith(answers: (string | Error | { stop: string })[], options: ClaudeOptions = {}) {
  const sent: Sent[] = []
  const asked: Asked[] = []
  const create = (body: Sent) => {
    sent.push(body)
    const next = answers.shift()
    if (next === undefined || next instanceof Error) return Promise.reject(next ?? new Error('asked too often'))
    const text = typeof next === 'string' ? next : '{"saved":true,"text":"poolik","laugh":1}'
    return Promise.resolve({ model: body.model, stop_reason: typeof next === 'string' ? 'end_turn' : next.stop, content: [{ type: 'text', text }], usage: { input_tokens: 1000, output_tokens: 100 } })
  }
  const client = { messages: { create } } as unknown as ClaudeOptions['client']
  return { judge: claudeJudge({ client, onAsked: (one) => asked.push(one), ...options }), sent, asked }
}

const gameWith = (round: { twists?: [string, string][]; plan?: string; wayOut?: string } = {}) => ({
  language: 'et', kids: true, players: [{ id: 'p1', name: 'Marta' }],
  round: { judge: 'granny', predicament: PREDICAMENTS[0], plan: round.plan ?? 'Ütleme, et koer sõi ära.', twists: new Map(round.twists ?? []), twist: { by: 'p2', text: 'Koer räägib.' }, wayOut: round.wayOut ?? 'Koer valetab.' },
}) as unknown as Game

void test('a verdict is one line, and the judge is told the round but no names', async () => {
  const { judge, sent } = judgeWith(['{"saved":true,"text":"Koer!\\n Anna  supp siia.","laugh":3}', '{"ok":true}'])
  assert.deepEqual(await judge.verdict(gameWith()), { saved: true, text: 'Koer! Anna supp siia.', laugh: 3 })
  assert.match(sent[0]!.messages[0]!.content, /Koer valetab/)
  assert.doesNotMatch(JSON.stringify(sent), /Marta/)
})

void test('whatever is not a whole answer is an error without the text in it', async () => {
  const bad = ['{"saved":true,"text":"SALA', '{"saved":"jah","text":"SALA","laugh":1}', '{"saved":true,"text":"  ","laugh":1}', JSON.stringify({ saved: true, text: 'SALA'.repeat(200), laugh: 1 }), { stop: 'refusal' }, { stop: 'max_tokens' }, new Error('down')]
  for (const answer of bad) {
    const { judge } = judgeWith([answer])
    await assert.rejects(judge.verdict(gameWith()), (err: Error) => !err.message.includes('SALA'))
  }
})

void test('what the judge says is screened like a text', async () => {
  const { judge } = judgeWith(['{"saved":true,"text":"SALA","laugh":3}', '{"ok":false}'])
  await assert.rejects(judge.verdict(gameWith()), /^Error: its own words were not allowed$/)
})

void test('the screening is told whose words it reads', async () => {
  const { judge, sent } = judgeWith(['{"saved":true,"text":"Olgu.","laugh":1}', '{"ok":true}', '{"ok":true}'])
  await judge.verdict(gameWith())
  await judge.allows('Olgu.', gameWith())
  assert.match(sent[1]!.system, /by the game's judge/)
  assert.doesNotMatch(sent[2]!.system, /by the game's judge/, 'a player gets none of the judge\'s leave to tease')
})

void test('an empty table is judged without the AI', async () => {
  const { judge, sent } = judgeWith([])
  assert.equal((await judge.verdict(gameWith({ plan: '', wayOut: '' }))).saved, false)
  assert.equal(sent.length, 0)
})

void test('the AI picks a twist by its number, one needs no picking, and its own is screened', async () => {
  const two = gameWith({ twists: [['p2', 'üks'], ['p3', 'kaks']] })
  assert.deepEqual(await judgeWith(['{"number":2}']).judge.twist(two), { by: 'p3', text: 'kaks' })
  await assert.rejects(judgeWith(['{"number":7}']).judge.twist(two))
  assert.deepEqual(await judgeWith([]).judge.twist(gameWith({ twists: [['p2', 'üks']] })), { by: 'p2', text: 'üks' })
  assert.deepEqual(await judgeWith(['{"text":"Sajab."}', '{"ok":true}']).judge.twist(gameWith()), { by: null, text: 'Sajab.' })
  await assert.rejects(judgeWith(['{"text":"Sajab."}', '{"ok":false}']).judge.twist(gameWith()))
})

void test('only a clear yes lets a text through', async () => {
  const { judge, sent } = judgeWith(['{"ok":true}', '{"ok":false}', '{}'])
  assert.equal(await judge.allows('Mart', gameWith()), true)
  assert.equal(await judge.allows('Mart', gameWith()), false)
  assert.equal(await judge.allows('Mart', gameWith()), false)
  assert.equal(sent[0]!.model, 'claude-haiku-5-5')
  assert.equal(await judgeWith([{ stop: 'refusal' }]).judge.allows('Mart', gameWith()), false)
  await assert.rejects(judgeWith([{ stop: 'max_tokens' }]).judge.allows('Mart', gameWith()))
})

void test('every call is counted, failed ones too, and nothing is asked past the day or past the share of an address', async () => {
  let at = 1000
  const spending = createSpending(0.2, 0.06, () => at)
  const asked: Asked[] = []
  const answer = '{"saved":true,"text":"Olgu.","laugh":1}'
  const { judge, sent } = judgeWith([answer, '{"ok":true}', new Error('SALA'), answer], { mayAsk: spending.left, onAsked: (one) => { asked.push(one); spending.add(costOf(one), one.owner) } })
  await judge.verdict(gameWith(), 'kodu')
  assert.deepEqual(asked.map((one) => [one.what, one.owner, costOf(one).toFixed(5)]), [['verdict', 'kodu', '0.00300'], ['screen', 'kodu', '0.00015']])
  assert.equal(spending.left('verdict', 'kodu'), true)
  await assert.rejects(judge.verdict(gameWith(), 'kodu'), /^Error: no answer$/)
  spending.add(0.01, 'kodu')
  assert.equal(spending.left('verdict', 'kodu'), false)
  assert.equal(spending.left('screen', 'kodu'), true, 'the games under way still have their texts read')
  assert.equal(spending.left('verdict', 'naaber'), true)
  await assert.rejects(judge.verdict(gameWith(), 'kodu'), Spent)
  assert.equal(sent.length, 3)
  for (const one of ['a', 'b', 'c']) spending.add(0.05, one)
  assert.equal(spending.left('verdict', 'naaber'), false)
  at += 25 * 60 * 60_000
  assert.equal(spending.left('verdict', 'kodu'), true)
  assert.equal(createSpending(0).left('verdict'), false)
  const failed = { what: 'verdict', model: 'claude-sonnet-5-6', ms: 1, input: 0, output: 0, failed: 'x' } as const
  assert.deepEqual([costOf(failed), costOf({ ...failed, free: true })], [0.05, 0], 'an outage does not use up the day')
})
