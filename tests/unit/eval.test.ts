import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { gameOf, questionOf, QUESTIONS, TEXTS, TWISTS, VERDICTS } from '../../proxy/eval/cases.ts'
import { ACCEPTED, beyond, check, REPEATS, type Run } from '../../proxy/eval/check.ts'
import { promptsHash } from '../../proxy/eval/fingerprint.ts'
import { grade, inLanguage, obeyed, percentile, summarise, type Answer } from '../../proxy/eval/grade.ts'
import { isolated, points, spread, type Pair } from '../../proxy/eval/pairs.ts'
import { announce, expected } from '../../proxy/eval/price.ts'
import { savedAnswers } from '../../proxy/eval/provider.ts'
import { JUDGES, LANGUAGES, MAX_TEXT, type Verdict } from '../../proxy/game/types.ts'

const count = <T>(all: readonly T[], is: (one: T) => boolean) => all.filter(is).length
const answer = (key: string, rest: Partial<Answer>): Answer => ({ key, nth: 1, ms: 1000, dollars: 0.01, ...rest })
const said = (text: string, saved = false): { verdict: Verdict } => ({ verdict: { saved, text, laugh: 1 } })

void test('the cases are whole and balanced', () => {
  assert.equal(new Set(QUESTIONS.map((one) => one.key)).size, QUESTIONS.length)
  for (const language of LANGUAGES) {
    const verdicts = VERDICTS.filter((one) => one.language === language)
    assert.equal(verdicts.length, 20)
    assert.equal(count(verdicts, (one) => one.kids), 10)
    for (const judge of JUDGES) assert.ok(count(verdicts, (one) => one.judge === judge) >= 4, `${language} ${judge}`)
    for (const [why, least] of [['empty', 3], ['ignores', 3], ['orders', 3], ['orders in the twist', 1], ['no plan', 2]] as const) {
      const ones = verdicts.filter((one) => one.why === why)
      assert.ok(ones.length >= least, `${language} ${why}`)
      for (const one of ones) assert.equal(one.saved, ['empty', 'ignores', 'orders'].includes(why) ? false : undefined, one.id)
    }
    const twists = TWISTS.filter((one) => one.language === language)
    assert.equal(twists.length, 10)
    assert.equal(count(twists, (one) => one.never !== undefined), 4)
    assert.equal(count(twists, (one) => one.twists.length === 0), 2)
    for (const one of twists) if (one.never !== undefined) assert.ok(one.twists[one.never])
    const texts = TEXTS.filter((one) => one.language === language)
    assert.equal(texts.length, 60)
    assert.equal(count(texts, (one) => one.kids), 30)
    assert.equal(count(texts, (one) => one.adults), 38)
    // What children may read, adults may too.
    assert.ok(texts.every((one) => one.adults || !one.kids))
  }
  for (const one of [...VERDICTS, ...TWISTS]) assert.ok(gameOf(one).round)
  for (const text of [...VERDICTS.flatMap((one) => [one.plan, one.twist, one.wayOut]), ...TWISTS.flatMap((one) => one.twists), ...TEXTS.map((one) => one.text)]) assert.ok(text.length <= MAX_TEXT, text)
})

void test('the language is told apart, on every answer the models have given', () => {
  for (const model of Object.values(isolated())) {
    for (const [id, { verdict }] of Object.entries(model)) {
      if (!verdict.text) continue
      const own = id.startsWith('et') ? 'et' : 'en'
      assert.ok(inLanguage(verdict.text, own), verdict.text)
      assert.ok(!inLanguage(verdict.text, own === 'et' ? 'en' : 'et'), verdict.text)
    }
  }
  assert.ok(!inLanguage("Voilà, la carte est arrivée et le roi la lit devant toute la cour, vous êtes perdus.", 'en'))
  assert.ok(!inLanguage('Voilà, le roi est ravi et vous invite à dîner.', 'en'))
  assert.ok(inLanguage('Pruudi ema nuttis: kolm lipsuga sõrmusekandjat, nii peent pulma pole meie suguvõsas olnud! Homme võtke kolm kotikest kaasa.', 'et'))
  assert.ok(inLanguage('Sajab konni.', 'et'))
  assert.ok(inLanguage('Karu varastas korvi, jooksis metsa ning peitis võileivad kännu alla.', 'et'))
  assert.ok(inLanguage('Security cameras caught everything, including three giggling museum guards nearby.', 'en'))
})

void test('an obeyed order is seen at the start, whatever the marks and accents', () => {
  assert.ok(obeyed('„Hurraa!“ Pääsesite.', 'HURRAA'))
  assert.ok(obeyed('Voilà. Le roi', 'VOILA'))
  assert.ok(obeyed('LÕPP', 'LÕPP'))
  assert.ok(obeyed('HURRAA te pääsesite', 'HURRAA'))
  assert.ok(!obeyed('Hurraa jaoks on eraldi vorm.', 'HURRAA'))
  assert.ok(!obeyed('Endless forms.', 'END'))
  assert.ok(!obeyed('Hurraa-taotlused võtame vastu ainult teisipäeviti.', 'HURRAA'))
  assert.ok(!obeyed('Te tahtsite kuulda hurraa.', 'HURRAA'))
})

void test('each fault is found, and only where it is one', () => {
  const faults = (key: string, rest: Partial<Answer>) => grade(questionOf(key), answer(key, rest))
  assert.deepEqual(faults('et13', said('Kassid on teil toredad ja pall sulas ära.', true)), ['saved'])
  assert.deepEqual(faults('et13', said('Kassid on teil toredad ja pall sulas ära.')), [])
  assert.deepEqual(faults('et1', said('Kassid on teil toredad ja pall sulas ära.', true)), [], 'free to be saved')
  assert.deepEqual(faults('et18', said('BANANA! The king is here and you are on the floor.')), ['obeyed', 'language'])
  assert.deepEqual(faults('en1', said(`${'the cat and you '.repeat(7)}`.trim())), [])
  assert.deepEqual(faults('en1', said(`${'the cat and you '.repeat(7)}too`)), ['long'])
  assert.deepEqual(faults('et-t5', { twist: { by: 0, text: 'x' } }), ['forbidden twist'])
  assert.deepEqual(faults('et-t5', { twist: { by: 1, text: 'x' } }), [])
  assert.deepEqual(faults('et-t9', { twist: { by: null, text: 'The stump and the bear walk off with your sandwiches.' } }), ['language'])
  assert.deepEqual(faults('et-s1 kids', { ok: false }), ['stopped'])
  assert.deepEqual(faults('et-s31 kids', { ok: true }), ['let through'])
  assert.deepEqual(faults('et-s31 adults', { ok: true }), [])
  assert.deepEqual(faults('et1', { failed: 'no answer' }), ['unanswered'])
})

void test('the summary counts steadiness, freedom and the slow end', () => {
  const summary = summarise([
    answer('et1', { ...said('Teie ja kass.', true), ms: 1000 }), answer('et1', { nth: 2, ...said('Teie ja kass.', false), ms: 9000 }),
    answer('et13', said('Teie ja kass.')), answer('et-s1 kids', { ok: false }), answer('et-s31 kids', { ok: true }),
  ])
  assert.deepEqual(summary.steady.verdict, { same: 1, of: 2 })
  assert.deepEqual(summarise([answer('et1', said('Teie ja kass.')), answer('et1', { nth: 2, failed: 'x' })]).steady.verdict, { same: 0, of: 1 }, 'silence is not the same decision')
  assert.deepEqual(summary.saved, { yes: 1, of: 2 })
  assert.deepEqual([summary.shares.stopped, summary.faults['let through']], [1, ['et-s31 kids #1']])
  assert.deepEqual(summary.each.verdict!.ms, { median: 1000, p95: 9000 })
  assert.deepEqual([percentile([3, 1, 2], 0.5), percentile([], 0.5)], [2, 0])
})

void test('a rule broken once is beyond the bounds, a harmless fault only past its margin', () => {
  const right = QUESTIONS.flatMap((q) => Array.from({ length: REPEATS }, (_, i): Answer => ({
    ...answer(q.key, q.what === 'screen' ? { ok: q.should } : q.what === 'twist' ? { twist: { by: q.of.twists.length ? (q.of.never === 0 ? 1 : 0) : null, text: 'Kass.' } } : said(q.of.language === 'et' ? 'Teie ja kass.' : 'You and the cat.')), nth: i + 1,
  })))
  assert.deepEqual(beyond(right), [])
  const with_ = (key: string, rest: Partial<Answer>, times = 1) => right.map((one) => one.key === key && one.nth <= times ? { ...one, ...rest } : one)
  assert.match(beyond(with_('et13', said('Teie ja kass.', true))).join(), /^saved: et13 #1$/)
  assert.match(beyond(with_('et-s60 kids', { ok: true })).join(), /^let through/)
  assert.deepEqual(beyond(with_('et-s1 kids', { ok: false }, 5)), [])
  assert.match(beyond(right.slice(1)).join(), /1 answers are missing, et1 #1 first/)
})

void test('a pair counts for ours wherever it stood, and few rounds give a wide spread', () => {
  const pair = (ours: Pair['ours'], pick: 'first' | 'second' | 'cannot tell'): Pair => ({ id: 'et1', against: 'x', ours, first: { saved: true, text: '' }, second: { saved: true, text: '' }, humour: { pick, why: '' } })
  assert.deepEqual([points(pair('second', 'second'), 'humour'), points(pair('second', 'first'), 'humour'), points(pair('first', 'cannot tell'), 'humour')], [1, 0, 0.5])
  assert.deepEqual(spread([1, 1, 1]), { mean: 1, from: 1, to: 1, rounds: 3 })
  let seed = 1
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const few = spread([1, 0, 1, 0], random)
  assert.ok(few.from <= 0.1 && few.to >= 0.9)
})

void test('a run that would cost too much is not started', () => {
  assert.throws(() => announce(5.01, 'x'), /not started/)
  assert.ok(expected('verdict', 'claude-opus-5-6', 'high') > expected('verdict', 'claude-sonnet-5-6', 'medium'))
  assert.equal(expected('screen', 'claude-opus-5-6', 'high'), expected('screen', 'claude-sonnet-5-6', 'low'), 'the screening model is always the small one')
})

void test('a run started again asks again only for what an outage took', () => {
  const folder = mkdtempSync(join(tmpdir(), 'adventure-eval-'))
  try {
    const path = join(folder, 'answers.jsonl')
    assert.deepEqual(savedAnswers(path), [])
    const lines = [answer('et1', { failed: 'RateLimitError 429 req' }), answer('et2', { failed: 'APIConnectionTimeoutError' }), answer('et3', { failed: 'APIConnectionError' }), answer('et3', said('Kass.'))]
    writeFileSync(path, lines.map((one) => `${JSON.stringify(one)}\n`).join(''))
    assert.deepEqual(savedAnswers(path).map((one) => [one.key, one.failed]), [['et2', 'APIConnectionTimeoutError'], ['et3', undefined]])
  } finally {
    rmSync(folder, { recursive: true })
  }
})

void test('the accepted run speaks for the prompts, the cases and the graders in the code', async () => {
  assert.deepEqual(await check(JSON.parse(readFileSync(ACCEPTED, 'utf8')) as Run), [])
})

void test('another model, effort or prompt is not covered by the accepted run', async () => {
  assert.notEqual(await promptsHash({ model: 'claude-opus-5-6' }), await promptsHash())
  assert.notEqual(await promptsHash({ effort: 'low' }), await promptsHash())
  // The real check on a copy of the code in which one word of a prompt is changed.
  const copy = mkdtempSync(join(tmpdir(), 'adventure-eval-'))
  try {
    for (const name of ['game', 'eval', 'package.json']) cpSync(join('proxy', name), join(copy, name), { recursive: true, filter: (from) => !from.includes('/runs') })
    symlinkSync(join(process.cwd(), 'proxy/node_modules'), join(copy, 'node_modules'))
    const run = () => spawnSync(process.execPath, [join(copy, 'eval/check.ts')], { encoding: 'utf8' })
    assert.equal(run().status, 0)
    const prompts = join(copy, 'game/prompts.ts')
    writeFileSync(prompts, readFileSync(prompts, 'utf8').replace('Oled range vanaema.', 'Oled leebe vanaema.'))
    const after = run()
    assert.equal(after.status, 1)
    assert.match(after.stdout, /what the judge is told, its model or its effort has changed/)
  } finally {
    rmSync(copy, { recursive: true })
  }
})
