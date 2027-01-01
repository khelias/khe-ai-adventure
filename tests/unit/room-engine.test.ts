import assert from 'node:assert/strict'
import { test } from 'node:test'
import { act, GRACE, newGame, putTwist, putVerdict, setOnline, tick, viewFor, type Dice, type Game } from '../../proxy/game/engine.ts'
import { PREDICAMENTS } from '../../proxy/game/predicaments.ts'
import { MAX_NAME, MAX_TEXT, type Action, type Mode, type Phase } from '../../proxy/game/types.ts'

function dice(seed = 1): Dice & { at: number } {
  let s = seed
  return {
    at: 0,
    random() { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646 },
    now() { return this.at },
  }
}
type D = ReturnType<typeof dice>

const NAMES = ['Mart', 'Liis', 'Jaan', 'Tiina', 'Kati', 'Peeter']

function table(count: number, mode: Mode = 'phones', d: D = dice()) {
  const game = newGame('BDFG', mode, 'et', true)
  for (let i = 0; i < count; i++) {
    const device = mode === 'phones' ? `d${i + 1}` : 'd1'
    setOnline(game, device, true, d)
    assert.equal(act(game, device, { type: 'join', name: NAMES[i]! }, d), null)
  }
  return { game, d }
}

const deviceOf = (game: Game, id: string) => game.players.find((p) => p.id === id)!.device
const rescuer = (game: Game) => game.round!.rescuer
const rest = (game: Game) => game.players.filter((p) => p.id !== rescuer(game)).map((p) => p.id)
const say = (game: Game, id: string, text: string, d: D) =>
  act(game, deviceOf(game, id), { type: 'write', player: id, round: game.round!.number, phase: game.phase, text }, d)
const bet = (game: Game, id: string, saved: boolean, d: D) =>
  act(game, deviceOf(game, id), { type: 'bet', player: id, round: game.round!.number, saved }, d)
const next = (game: Game, d: D, device = deviceOf(game, rescuer(game))) =>
  act(game, device, { type: 'next', round: game.round!.number, phase: game.phase }, d)

function start(game: Game, d: D) {
  assert.equal(act(game, 'd1', { type: 'start' }, d), null)
}

// Plays the round up to the bets; the first of the others writes the twist that is picked.
function playPhones(game: Game, d: D, saved: boolean, laugh = 1) {
  assert.equal(next(game, d), null)
  say(game, rescuer(game), 'plaan', d)
  for (const id of rest(game)) say(game, id, `vimka ${id}`, d)
  assert.equal(game.phase, 'picking')
  const by = rest(game)[0]!
  putTwist(game, { by, text: `vimka ${by}` }, d)
  say(game, rescuer(game), 'väljapääs', d)
  rest(game).forEach((id, i) => bet(game, id, i === 0, d))
  assert.equal(game.phase, 'reveal')
  next(game, d)
  assert.equal(game.phase, 'judging')
  putVerdict(game, { saved, text: 'otsus', laugh }, d)
  return by
}

void test('phones: a round goes through every phase and gives the points', () => {
  const { game, d } = table(4)
  start(game, d)
  const hero = rescuer(game)
  const by = playPhones(game, d, true)
  const score = (id: string) => game.players.find((p) => p.id === id)!.score
  assert.equal(score(hero), 2)
  assert.equal(score(by), 2, 'the picked twist and a right bet')
  assert.deepEqual(rest(game).slice(1).map(score), [0, 0], 'the wrong bets')
  assert.equal(game.phase, 'verdict')
  next(game, d)
  assert.equal(game.round!.number, 2)
  assert.equal(game.phase, 'trouble')
})

void test('a lost round gives the rescuer nothing and pays who bet against', () => {
  const { game, d } = table(3)
  start(game, d)
  const hero = rescuer(game)
  playPhones(game, d, false)
  assert.equal(game.players.find((p) => p.id === hero)!.score, 0)
  assert.equal(game.players.find((p) => p.id === rest(game)[1])!.score, 1)
})

void test('one phone: the plan, the twist with its author, the way out and open bets come in turn', () => {
  const { game, d } = table(3, 'table')
  start(game, d)
  assert.equal(game.until, null, 'nothing closes by itself')
  next(game, d)
  assert.equal(say(game, rest(game)[0]!, 'vara', d), 'late', 'others do not write now')
  assert.equal(say(game, rescuer(game), 'plaan', d), null)
  assert.equal(game.phase, 'twist')
  const twist = (by: string) => act(game, 'd1', { type: 'twist', by, round: 1, text: 'vimka' }, d)
  assert.equal(twist(rescuer(game)), 'bad', 'the rescuer cannot be the author')
  assert.equal(twist(rest(game)[1]!), null)
  assert.equal(say(game, rescuer(game), 'väljapääs', d), null)
  assert.equal(game.phase, 'bet')
  bet(game, rest(game)[0]!, true, d)
  assert.equal(next(game, d), 'notYours', 'one pawn is still to be moved')
  bet(game, rest(game)[1]!, true, d)
  bet(game, rest(game)[0]!, false, d)
  assert.equal(viewFor(game, 'd1', d).round!.bets![rest(game)[0]!], false, 'a pawn may be moved back')
  next(game, d)
  assert.equal(game.phase, 'judging')
  putVerdict(game, { saved: false, text: 'otsus', laugh: 2 }, d)
  assert.equal(game.players.find((p) => p.id === rest(game)[1])!.score, 1)
  assert.equal(game.players.find((p) => p.id === rest(game)[0])!.score, 1)
})

for (const [count, rounds] of [[3, 6], [4, 4], [5, 5], [6, 6]] as const) {
  void test(`${count} players: ${rounds} rounds, everyone rescues equally often`, () => {
    const { game, d } = table(count, 'phones', dice(count * 7))
    start(game, d)
    const heroes: string[] = [], judges: string[] = [], kinds: string[] = [], ids: string[] = []
    while (game.phase !== 'end') {
      heroes.push(rescuer(game)); judges.push(game.round!.judge)
      kinds.push(game.round!.predicament.kind); ids.push(game.round!.predicament.id)
      playPhones(game, d, d.random() < 0.5)
      next(game, d)
    }
    assert.equal(heroes.length, rounds)
    for (const p of game.players) assert.equal(heroes.filter((h) => h === p.id).length, rounds / count)
    assert.equal(new Set(ids).size, rounds, 'no predicament comes twice')
    for (let i = 1; i < rounds; i++) {
      assert.notEqual(judges[i], judges[i - 1])
      assert.notEqual(kinds[i], kinds[i - 1])
      assert.notEqual(heroes[i], heroes[i - 1])
    }
    assert.equal(new Set(judges.slice(0, 4)).size, 4, 'every judge sits before one comes back')
  })
}

void test('a second game goes on with fresh predicaments, and a long evening starts them over', () => {
  const { game, d } = table(6)
  const seen: string[] = []
  for (let n = 0; n < 6; n++) {
    start(game, d)
    while (game.phase !== 'end') {
      seen.push(game.round!.predicament.id)
      playPhones(game, d, true)
      next(game, d)
    }
    assert.equal(act(game, 'd1', { type: 'again' }, d), null)
    assert.equal(game.phase, 'lobby')
    assert.ok(game.players.every((p) => p.score === 0))
  }
  assert.equal(new Set(seen.slice(0, PREDICAMENTS.length)).size, PREDICAMENTS.length)
  assert.equal(seen.length, 36)
})

void test('nothing secret is in another device\'s view', () => {
  const { game, d } = table(4)
  start(game, d)
  next(game, d)
  const hero = rescuer(game), [a, b, c] = rest(game) as [string, string, string]
  say(game, hero, 'SALAPLAAN', d)
  say(game, a, 'SALAVIMKA', d)
  const seen = (id: string) => JSON.stringify(viewFor(game, deviceOf(game, id), d))
  const tv = () => JSON.stringify(viewFor(game, 'tv', d))
  for (const text of [seen(b), seen(c), tv()]) assert.doesNotMatch(text, /SALA/)
  assert.match(seen(hero), /SALAPLAAN/)
  assert.doesNotMatch(seen(hero), /SALAVIMKA/)
  assert.match(seen(a), /SALAVIMKA/)
  say(game, b, 'x', d); say(game, c, 'KAOTAJA', d)
  assert.doesNotMatch(tv(), /SALA/, 'not while the judge is choosing either')
  putTwist(game, { by: b, text: 'x' }, d)
  assert.match(tv(), /SALAPLAAN/, 'the plan is read out with the twist')
  assert.doesNotMatch(tv() + seen(hero), /SALAVIMKA|KAOTAJA/, 'the twists that were not picked stay secret')
  bet(game, a, true, d)
  say(game, hero, 'SALATEE', d)
  for (const id of [hero, b, c]) {
    const view = viewFor(game, deviceOf(game, id), d)
    assert.equal(view.round!.bets, null)
    assert.equal(view.round!.wayOut, null)
    assert.equal(view.mine.some((m) => m.bet !== null), false)
  }
  assert.doesNotMatch(tv() + seen(b), /SALATEE/)
  bet(game, b, true, d); bet(game, c, false, d)
  assert.match(tv(), /SALATEE/)
})

void test('a player who vanishes never holds the table', () => {
  const { game, d } = table(4)
  start(game, d)
  next(game, d)
  const hero = rescuer(game), [a, b, c] = rest(game) as [string, string, string]
  say(game, hero, 'plaan', d); say(game, a, 'v', d); say(game, b, 'v', d)
  assert.equal(game.phase, 'write', 'waits for the one who is here')
  setOnline(game, deviceOf(game, c), false, d)
  assert.equal(game.phase, 'picking', 'and not for the one who left')
  putTwist(game, { by: a, text: 'v' }, d)
  say(game, hero, 'tee', d); bet(game, a, true, d)
  setOnline(game, deviceOf(game, b), false, d)
  assert.equal(game.phase, 'reveal', 'nor for a bet')
})

void test('a rescuer whose phone locks while thinking has the whole clock for the plan and the way out', () => {
  const { game, d } = table(3)
  start(game, d)
  next(game, d)
  const hero = rescuer(game), [a, b] = rest(game) as [string, string]
  const phone = deviceOf(game, hero)
  say(game, a, 'v', d); say(game, b, 'v', d)
  d.at += 55_000
  setOnline(game, phone, false, d)
  assert.equal(game.phase, 'write', 'the plan is waited for')
  const waitedFor = () => viewFor(game, 'tv', d).players.filter((p) => p.waitedFor).map((p) => p.id)
  assert.deepEqual(waitedFor(), [hero], 'and every screen may know it')
  setOnline(game, phone, true, d)
  assert.equal(say(game, hero, 'plaan', d), null)
  assert.equal(game.phase, 'picking')
  putTwist(game, { by: a, text: 'v' }, d)

  setOnline(game, phone, false, d)
  bet(game, a, true, d); bet(game, b, true, d)
  assert.equal(game.phase, 'answer', 'the way out is waited for')
  setOnline(game, phone, true, d)
  assert.equal(say(game, hero, 'tee', d), null)
  assert.equal(game.phase, 'reveal')
  assert.deepEqual([game.round!.plan, game.round!.wayOut], ['plaan', 'tee'])
})

void test('a rescuer who has left for good holds a phase no longer than its clock', () => {
  const { game, d } = table(3)
  start(game, d)
  next(game, d)
  const [a, b] = rest(game) as [string, string]
  setOnline(game, deviceOf(game, rescuer(game)), false, d)
  const runsOut = (phase: Phase) => {
    assert.equal(game.phase, phase)
    d.at = game.until! + GRACE
    assert.equal(tick(game, d), true)
  }
  say(game, a, 'v', d); say(game, b, 'v', d)
  runsOut('write')
  putTwist(game, { by: a, text: 'v' }, d)
  bet(game, a, true, d); bet(game, b, true, d)
  runsOut('answer')
  assert.equal(game.phase, 'reveal')
  assert.deepEqual([game.round!.plan, game.round!.wayOut], ['', ''])
})

void test('a rescuer who chose to leave the game is not waited for, unless they come back', () => {
  const { game, d } = table(3)
  start(game, d)
  next(game, d)
  const hero = rescuer(game), [a, b] = rest(game) as [string, string]
  const phone = deviceOf(game, hero)
  const leave = (device: string) => act(game, device, { type: 'leave', player: hero }, d)
  assert.equal(leave(deviceOf(game, a)), 'started', 'nobody leaves for another')
  say(game, a, 'v', d); say(game, b, 'v', d)
  assert.equal(leave(phone), null)
  assert.equal(game.players.length, 3, 'the place stays')
  assert.equal(game.phase, 'picking', 'at once')
  setOnline(game, phone, false, d)
  putTwist(game, { by: a, text: 'v' }, d)
  setOnline(game, phone, true, d)
  bet(game, a, true, d)
  leave(phone)
  act(game, phone, { type: 'change', player: hero, round: 1, phase: 'answer' }, d)
  setOnline(game, phone, false, d)
  bet(game, b, true, d)
  assert.equal(game.phase, 'answer', 'another tab on the same seat plays on')
  assert.equal(leave(phone), null)
  assert.equal(game.phase, 'reveal')
})

void test('a rescuer who has sent the plan and gone is not waited for, and a table with nobody at it does not close early', () => {
  const { game, d } = table(3)
  start(game, d)
  next(game, d)
  const hero = rescuer(game), [a, b] = rest(game) as [string, string]
  say(game, hero, 'plaan', d)
  setOnline(game, deviceOf(game, hero), false, d)
  say(game, a, 'v', d)
  setOnline(game, deviceOf(game, a), false, d)
  setOnline(game, deviceOf(game, b), false, d)
  assert.equal(game.phase, 'write', 'nobody is here to go on')
  setOnline(game, deviceOf(game, a), true, d)
  assert.equal(game.phase, 'picking')
})

void test('the rescuer sets the pace until they are gone, and a verdict anyone may leave', () => {
  const { game, d } = table(3)
  start(game, d)
  const hero = deviceOf(game, rescuer(game)), other = deviceOf(game, rest(game)[0]!)
  const may = (device: string) => viewFor(game, device, d).mayGoOn
  assert.deepEqual([may(hero), may(other), may('tv')], [true, false, false])
  assert.equal(next(game, d, other), 'notYours')
  setOnline(game, hero, false, d)
  assert.deepEqual([may(other), may('tv')], [true, false])
  setOnline(game, hero, true, d)
  playPhones(game, d, true)
  assert.deepEqual([may(hero), may(other), may('tv')], [true, true, false])
})

void test('every phase of a phone game closes by itself, so an empty table reaches the end', () => {
  const { game, d } = table(3)
  start(game, d)
  for (const p of game.players) setOnline(game, p.device, false, d)
  const seen = new Set<Phase>()
  for (let i = 0; i < 200 && game.phase !== 'end'; i++) {
    seen.add(game.phase)
    if (game.phase === 'picking') putTwist(game, { by: null, text: 'keegi ei kirjutanud' }, d)
    else if (game.phase === 'judging') putVerdict(game, { saved: false, text: 'otsus', laugh: 1 }, d)
    else {
      assert.ok(game.until !== null, game.phase)
      d.at = game.until
      assert.equal(tick(game, d), false, 'the last words still get in')
      d.at += GRACE
      assert.equal(tick(game, d), true)
    }
  }
  assert.equal(game.phase, 'end')
  assert.deepEqual([...seen].sort(), ['answer', 'judging', 'picking', 'reveal', 'trouble', 'verdict', 'write'])
  assert.equal(viewFor(game, 'd1', d).best, null)
})

void test('an answer being rewritten is waited for, and the old one stands when time runs out', () => {
  const { game, d } = table(3)
  start(game, d)
  next(game, d)
  const hero = rescuer(game), [first, second] = rest(game) as [string, string]
  const change = (id: string, device = deviceOf(game, id)) =>
    act(game, device, { type: 'change', player: id, round: 1, phase: game.phase }, d)
  say(game, hero, 'esimene', d)
  say(game, first, 'a', d)
  assert.equal(change(hero, deviceOf(game, first)), 'notYours')
  assert.equal(change(hero), null)
  assert.equal(viewFor(game, 'd1', d).players.find((p) => p.id === hero)!.done, false)
  say(game, second, 'b', d)
  assert.equal(game.phase, 'write', 'the plan is still being rewritten')
  say(game, hero, 'teine', d)
  assert.equal(game.phase, 'picking')
  assert.equal(game.round!.plan, 'teine')

  putTwist(game, { by: first, text: 'a' }, d)
  bet(game, first, true, d)
  change(first)
  bet(game, second, true, d)
  say(game, hero, 'tee', d)
  assert.equal(game.phase, 'answer')
  d.at += 60_000 + GRACE
  tick(game, d)
  assert.equal(game.phase, 'reveal')
  assert.equal(game.round!.bets.get(first), true)
  assert.equal(change(first), null)
  assert.equal(game.phase, 'reveal')
})

void test('a second tap and a late one do nothing', () => {
  const { game, d } = table(3)
  start(game, d)
  const tap: Action = { type: 'next', round: 1, phase: 'trouble' }
  const device = deviceOf(game, rescuer(game))
  assert.equal(act(game, device, tap, d), null)
  assert.equal(act(game, device, tap, d), 'late')
  assert.equal(act(game, 'd2', tap, d), 'late')
  assert.equal(game.phase, 'write')
  assert.equal(act(game, 'd1', { type: 'start' }, d), 'late')
  const hero = rescuer(game)
  say(game, hero, 'esimene', d)
  say(game, hero, 'parandatud', d)
  assert.equal(game.round!.plan, 'parandatud', 'a text may be changed until the phase closes')
  for (const id of rest(game)) say(game, id, 'v', d)
  assert.equal(act(game, deviceOf(game, hero), { type: 'write', player: hero, round: 1, phase: 'write', text: 'hilja' }, d), 'late')
  putTwist(game, { by: null, text: 'v' }, d)
  putTwist(game, { by: null, text: 'teine' }, d)
  assert.equal(game.round!.twist!.text, 'v')
})

void test('two players on one device, and nobody plays for another device', () => {
  const d = dice()
  const game = newGame('BDFG', 'phones', 'et', true)
  setOnline(game, 'd1', true, d); setOnline(game, 'd2', true, d)
  act(game, 'd1', { type: 'join', name: 'Mart' }, d); act(game, 'd1', { type: 'join', name: 'Kati' }, d)
  act(game, 'd2', { type: 'join', name: 'Liis' }, d)
  start(game, d); next(game, d)
  assert.equal(viewFor(game, 'd1', d).mine.length, 2)
  assert.equal(act(game, 'd2', { type: 'write', player: 'p1', round: 1, phase: 'write', text: 'x' }, d), 'notYours')
  assert.equal(act(game, 'tv', { type: 'next', round: 1, phase: 'write' }, d), 'notYours')
  assert.equal(act(game, 'd2', { type: 'bet', player: 'p2', round: 1, saved: true }, d), 'late')
  for (const p of game.players) say(game, p.id, `t ${p.name}`, d)
  assert.equal(game.phase, 'picking', 'both players of the shared phone were waited for')
})

void test('the lobby: names, colours, room and who may start', () => {
  const { game, d } = table(2)
  assert.equal(act(game, 'd1', { type: 'start' }, d), 'few')
  const join = (device: string, name: string) => act(game, device, { type: 'join', name }, d)
  assert.equal(join('d3', '  '), 'empty')
  assert.equal(join('d3', 'x'.repeat(MAX_NAME + 1)), 'long')
  assert.equal(join('d3', 'mart'), 'taken')
  assert.equal(join('d1', 'Mart'), null, 'the same phone asking twice is no second player')
  assert.equal(game.players.length, 2)
  assert.equal(join('d3', 'Jaan\u202e\n Kask'), null)
  assert.equal(game.players[2]!.name, 'Jaan Kask')
  assert.equal(act(game, 'd2', { type: 'leave', player: 'p1' }, d), 'notYours')
  assert.equal(act(game, 'd1', { type: 'leave', player: 'p1' }, d), null)
  assert.equal(join('d4', 'Uus'), null)
  assert.equal(new Set(game.players.map((p) => p.color)).size, 3, 'a freed colour is given again, never doubled')
  assert.equal(act(game, 'tv', { type: 'start' }, d), 'notYours')
  for (const name of ['A', 'B', 'C']) join('d5', name)
  assert.equal(join('d6', 'Seitsmes'), 'full')
  assert.equal(join('d5', 'C'), null, 'the sixth asking twice is told nothing else')
  // Somebody has gone home: another player clears the place, a TV cannot.
  setOnline(game, 'd5', false, d)
  assert.equal(act(game, 'tv', { type: 'leave', player: game.players.at(-1)!.id }, d), 'notYours')
  assert.equal(act(game, 'd2', { type: 'leave', player: game.players.at(-1)!.id }, d), null)
  assert.equal(act(game, 'd2', { type: 'start' }, d), null)
  assert.equal(join('d6', 'Hiline'), 'started')
  assert.equal(act(game, 'd2', { type: 'kids', on: false }, d), 'started')
})

void test('texts are one line, not empty and not too long', () => {
  const { game, d } = table(3)
  start(game, d); next(game, d)
  const hero = rescuer(game)
  assert.equal(say(game, hero, ' \n ', d), 'empty')
  assert.equal(say(game, hero, 'õ'.repeat(MAX_TEXT + 1), d), 'long')
  assert.equal(say(game, hero, 'õ'.repeat(MAX_TEXT), d), null)
  assert.equal(say(game, hero, 'üks\nkaks', d), null)
  assert.equal(game.round!.plan, 'üks kaks')
})

void test('the best twist of the evening is told at the end', () => {
  const { game, d } = table(3)
  start(game, d)
  let best = ''
  for (let n = 1; game.phase !== 'end'; n++) {
    const by = playPhones(game, d, true, n === 3 ? 3 : 2)
    if (n === 3) best = by
    assert.equal(viewFor(game, 'd1', d).best, null)
    next(game, d)
  }
  assert.equal(viewFor(game, 'd1', d).best!.by, best)
})

void test('the predicaments: thirty, both languages, short enough to read out', () => {
  assert.equal(PREDICAMENTS.length, 30)
  assert.equal(new Set(PREDICAMENTS.map((p) => p.id)).size, 30)
  for (const p of PREDICAMENTS) {
    for (const text of [p.et, p.en]) {
      assert.ok(text.length > 60 && text.length < 260, `${p.id}: ${text.length}`)
      assert.match(text, /[.?!“"]$/)
    }
  }
})
