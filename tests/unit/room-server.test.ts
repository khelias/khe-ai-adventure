import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import type { AddressInfo } from 'node:net'
import { after, before, test } from 'node:test'
import { Spent, writtenJudge, type Judge } from '../../proxy/game/judge.ts'
import { createRooms } from '../../proxy/game/rooms.ts'
import { createServer } from '../../proxy/game/server.ts'
import type { Action, Phase, RoomView } from '../../proxy/game/types.ts'

const ORIGIN = 'http://localhost:5173'
const lines: string[] = []
let fail = false
let hang = false
let screening: Promise<void> | null = null
let screened = 0
// Moved forward by a test; the rooms' own clock still beats every half a second.
let ahead = 0
const judge: Judge = {
  async allows(text) {
    screened++
    await screening
    return !text.includes('PAHA')
  },
  twist: (game) => fail ? Promise.reject(new Error('no answer')) : Promise.resolve({ by: [...game.round!.twists][0]![0], text: 'valitud' }),
  verdict: () => hang ? new Promise(() => {}) : fail ? Promise.reject(new Error('no answer')) : Promise.resolve({ saved: true, text: 'pääsesid', laugh: 2 }),
}
const { app, rooms } = createServer(judge, { log: (line) => lines.push(line), maxRooms: 20, maxHeld: 1000, judging: 50, perAddress: { rooms: 1000, misses: 1000, networkMisses: 1000, texts: 10000, streams: 1000 }, dice: { random: Math.random, now: () => Date.now() + ahead } })
let base = ''
let close: () => void
before(async () => {
  await new Promise<void>((done) => {
    const server = app.listen(0, '127.0.0.1', () => {
      base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
      done()
    })
    close = () => { rooms.stop(); server.closeAllConnections(); server.close() }
  })
})
after(() => close())

let asks = 0
const ask = () => (++asks).toString(16).padStart(32, '0')

const post = (path: string, body: unknown, key?: string, origin = ORIGIN) =>
  fetch(base + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: origin, ...(key ? { Authorization: `Bearer ${key}` } : {}) },
    body: JSON.stringify(body),
  })

class Phone {
  view!: RoomView
  code: string
  key: string
  #stop = new AbortController()
  constructor(seat: { code: string; key: string }) { this.code = seat.code; this.key = seat.key }
  static async first() { return new Phone((await (await post('/rooms', { mode: 'phones', language: 'et', kids: true, ask: ask() })).json()) as Phone).open() }
  static async join(code: string) { return new Phone((await (await post(`/rooms/${code}/join`, { ask: ask() })).json()) as Phone).open() }
  async open() {
    const res = await fetch(`${base}/rooms/${this.code}/stream`, { headers: { Origin: ORIGIN, Authorization: `Bearer ${this.key}` }, signal: this.#stop.signal })
    assert.equal(res.status, 200)
    assert.equal(res.headers.get('x-accel-buffering'), 'no')
    void this.#read(res.body!.pipeThrough(new TextDecoderStream()).getReader()).catch(() => {})
    await this.until(() => Boolean(this.view))
    return this
  }
  async #read(reader: ReadableStreamDefaultReader<string>) {
    for (let rest = ''; ;) {
      const { done, value } = await reader.read()
      if (done) return
      const parts = (rest + value).split('\n\n')
      rest = parts.pop()!
      for (const part of parts) if (part.startsWith('data: ')) this.view = JSON.parse(part.slice(6)) as RoomView
    }
  }
  async until(ok: () => boolean) {
    for (let i = 0; i < 400; i++) {
      if (ok()) return
      await new Promise((done) => setTimeout(done, 5))
    }
    assert.fail(`never came: ${ok.toString()} in ${JSON.stringify(this.view)}`)
  }
  async act(action: Action) {
    const res = await post(`/rooms/${this.code}/act`, action, this.key)
    return res.status === 204 ? null : ((await res.json()) as { error: string }).error
  }
  leave() { this.#stop.abort() }
}

// Whoever may move the table on does.
async function goOn(phones: Phone[], round: number, phase: Phase) {
  const may = () => phones.find((p) => p.view.phase === phase && p.view.round!.number === round && p.view.mayGoOn)
  await phones[0]!.until(() => Boolean(may()))
  assert.equal(await may()!.act({ type: 'next', round, phase }), null)
}

async function threeAtTheTable() {
  const a = await Phone.first()
  const b = await Phone.join(a.code.toLowerCase()), c = await Phone.join(a.code)
  for (const [phone, name] of [[a, 'Mart'], [b, 'Liis'], [c, 'Jaan']] as const) assert.equal(await phone.act({ type: 'join', name }), null)
  return [a, b, c]
}

void test('three phones and a TV play a round', async () => {
  const phones = await threeAtTheTable()
  const tv = await Phone.join(phones[0]!.code)
  await tv.until(() => tv.view.players.length === 3)
  assert.equal(await phones[0]!.act({ type: 'start' }), null)
  await tv.until(() => tv.view.phase === 'trouble')
  await goOn(phones, 1, 'trouble')
  for (const p of phones) {
    await p.until(() => p.view.phase === 'write')
    assert.equal(await p.act({ type: 'write', player: p.view.mine[0]!.id, round: 1, phase: 'write', text: 'tekst' }), null)
  }
  await tv.until(() => tv.view.phase === 'answer')
  assert.equal(tv.view.round!.twist!.text, 'valitud')
  for (const p of phones) {
    const player = p.view.mine[0]!.id
    const mine = player === tv.view.round!.rescuer
    assert.equal(await p.act(mine ? { type: 'write', player, round: 1, phase: 'answer', text: 'tee' } : { type: 'bet', player, round: 1, saved: true }), null)
  }
  await tv.until(() => tv.view.phase === 'reveal')
  assert.equal(Object.keys(tv.view.round!.bets!).length, 2)
  await goOn(phones, 1, 'reveal')
  await tv.until(() => tv.view.phase === 'verdict')
  assert.equal(tv.view.round!.verdict!.text, 'pääsesid')
  // A text that would do nothing anyway is not screened.
  const before = screened
  assert.equal(await phones[0]!.act({ type: 'write', player: 'p1', round: 1, phase: 'verdict', text: 'PAHA' }), 'late')
  assert.equal(screened, before)

  fail = true
  await goOn(phones, 1, 'verdict')
  await goOn(phones, 2, 'trouble')
  await phones[0]!.until(() => phones[0]!.view.phase === 'write')
  // A text the screening refuses reaches nobody.
  assert.equal(await phones[0]!.act({ type: 'write', player: 'p1', round: 2, phase: 'write', text: 'PAHA' }), 'blocked')
  for (const p of phones) await p.act({ type: 'write', player: p.view.mine[0]!.id, round: 2, phase: 'write', text: 'SALAJANE' })
  await tv.until(() => tv.view.phase === 'answer')
  assert.deepEqual(lines.filter((line) => line.startsWith('proxy: error')), ['proxy: error judge twist: no answer'])
  assert.ok(lines.includes('judge blocked: write kids=true'))
  assert.doesNotMatch(lines.join(), /SALAJANE/)
  fail = false
  for (const p of [...phones, tv]) p.leave()
})

void test('the same phone comes back to its place', async () => {
  const phones = await threeAtTheTable()
  const back = await new Phone(phones[1]!).open()
  assert.deepEqual(back.view.mine.map((m) => m.id), ['p2'])
  assert.equal(back.view.players.length, 3)
  for (const p of [...phones, back]) p.leave()
})

void test('a wrong code, key, origin, action or size', async () => {
  const phone = await Phone.first()
  assert.equal((await post('/rooms/ZZZZ/join', { ask: ask() })).status, 404)
  assert.equal((await post(`/rooms/${phone.code}/join`, {})).status, 400)
  const other = `${phone.key.split('.')[0]}.${'0'.repeat(48)}`
  assert.equal((await post(`/rooms/${phone.code}/act`, { type: 'start' }, other)).status, 404)
  assert.equal((await fetch(`${base}/rooms/${phone.code}/stream`, { headers: { Origin: ORIGIN } })).status, 404)
  assert.equal((await post('/rooms', { mode: 'phones', language: 'et', kids: true, ask: ask() }, undefined, 'https://example.com')).status, 403)
  assert.equal((await post('/rooms', { mode: 'phones', language: 'xx', kids: true, ask: ask() })).status, 400)
  for (const bad of [null, {}, { type: 'toString' }, { type: 'join' }, { type: 'bet', player: 'p1', round: '1', saved: true }]) {
    assert.equal((await post(`/rooms/${phone.code}/act`, bad, phone.key)).status, 400, JSON.stringify(bad))
  }
  assert.equal((await post(`/rooms/${phone.code}/act`, { type: 'join', name: 'x'.repeat(5000) }, phone.key)).status, 413)
  phone.leave()
})

const toWrite = async () => {
  const phones = await threeAtTheTable()
  await phones[0]!.act({ type: 'start' })
  await goOn(phones, 1, 'trouble')
  for (const p of phones) await p.until(() => p.view.phase === 'write')
  return phones
}
const beat = () => new Promise((done) => setTimeout(done, 700))

void test('a text sent in time counts even when its screening is slow', async () => {
  const phones = await toWrite()
  const rescuer = phones.find((p) => p.view.mine[0]!.id === p.view.round!.rescuer)!
  let done = () => {}
  screening = new Promise((resolve) => { done = resolve })
  const sent = rescuer.act({ type: 'write', player: rescuer.view.mine[0]!.id, round: 1, phase: 'write', text: 'viimasel hetkel' })
  await beat()
  ahead += 120_000
  await beat()
  assert.equal(rescuer.view.phase, 'write', 'the phase waits for the screening')
  done()
  screening = null
  assert.equal(await sent, null)
  // Nobody wrote a twist, which this judge cannot take; the written one makes one up.
  await rescuer.until(() => rescuer.view.phase === 'answer')
  assert.equal(rescuer.view.round!.plan, 'viimasel hetkel')

  // The verdict never comes; the written judge speaks instead.
  hang = true
  ahead += 120_000
  await rescuer.until(() => rescuer.view.phase === 'reveal')
  await rescuer.act({ type: 'next', round: 1, phase: 'reveal' })
  await rescuer.until(() => rescuer.view.phase === 'verdict')
  assert.match(lines.at(-1)!, /^proxy: error judge verdict: no answer in 50 ms$/)
  hang = false
  for (const p of phones) p.leave()
})

void test('two tabs on one seat both get the picture', async () => {
  const phones = await threeAtTheTable()
  const tab = await new Phone(phones[0]!).open()
  await phones[1]!.act({ type: 'kids', on: false })
  await tab.until(() => !tab.view.kids)
  await phones[0]!.until(() => !phones[0]!.view.kids)
  for (const p of [...phones, tab]) p.leave()
})

void test('a TV that waits longer than an unused room lives may lose its line for a moment', async () => {
  const tv = await Phone.first()
  ahead += 6 * 60_000
  await beat()
  tv.leave()
  await beat()
  const back = await new Phone(tv).open()
  assert.equal(back.view.phase, 'lobby')
  back.leave()
})

void test('who only watches is counted and can be sent away, and the host clears any place', async () => {
  const phones = await threeAtTheTable()
  const [host, second] = phones as [Phone, Phone]
  const stranger = await Phone.join(host.code)
  await host.until(() => host.view.watching === 1)
  assert.equal(stranger.view.host, false)
  assert.equal(await stranger.act({ type: 'clear' }), 'notYours')
  assert.equal(await second.act({ type: 'clear' }), null)
  await host.until(() => host.view.watching === 0)
  assert.equal(await stranger.act({ type: 'join', name: 'Tiina' }), 'gone')
  assert.equal(await second.act({ type: 'leave', player: 'p3' }), 'notYours')
  assert.equal(await host.act({ type: 'leave', player: 'p3' }), null)
  for (const p of phones) p.leave()
})

class Deaf extends EventEmitter {
  writableLength = 0
  gone = false
  write(line: string) { this.writableLength += line.length }
  destroy() { this.gone = true; this.emit('close') }
  end() {}
}

void test('a device that reads nothing is let go before it fills the memory', async () => {
  const phone = await Phone.first()
  // How much a real line takes before it fills is up to the system, so this one takes nothing.
  const deaf = new Deaf()
  assert.equal(rooms.connect(phone.code, phone.key, deaf as unknown as Parameters<typeof rooms.connect>[2]), true)
  for (let i = 0; i < 1000 && !deaf.gone; i++) await phone.act({ type: 'kids', on: i % 2 === 0 })
  assert.equal(deaf.gone, true)
  assert.ok(deaf.writableLength < 70_000)
  assert.equal(await phone.act({ type: 'join', name: 'Mart' }), null, 'its other line goes on')
  phone.leave()
})

void test('a phone that has gone quiet is away after a while, and the table goes on without it', async () => {
  const phones = await threeAtTheTable()
  await phones[0]!.act({ type: 'start' })
  await phones[0]!.until(() => phones[0]!.view.phase === 'trouble')
  const { rescuer } = phones[0]!.view.round!
  const hero = phones.find((p) => p.view.mine[0]!.id === rescuer)!, [other] = phones.filter((p) => p !== hero) as [Phone]
  const away = () => other.view.players.find((p) => p.id === rescuer)!.away
  hero.leave()
  await beat()
  assert.equal(away(), false, 'a phone that locks for a moment is still here')
  assert.equal(other.view.mayGoOn, false)
  ahead += 21_000
  await other.until(() => away() && other.view.mayGoOn)
  const back = await new Phone(hero).open()
  await other.until(() => !away())
  for (const p of [...phones, back]) p.leave()
})

void test('a TV that sleeps for long comes back, and gives its place up only to somebody new', async () => {
  const phones = await threeAtTheTable()
  const { code } = phones[0]!
  const tv = await Phone.join(code)
  tv.leave()
  await beat()
  ahead += 6 * 60_000
  await beat()
  const back = await new Phone(tv).open()
  assert.equal(back.view.players.length, 3)
  back.leave()
  await beat()
  const others = await Promise.all(Array.from({ length: 8 }, () => Phone.join(code)))
  const join = () => post(`/rooms/${code}/join`, { ask: ask() })
  assert.equal((await join()).status, 409)
  ahead += 6 * 60_000
  assert.equal((await join()).status, 201)
  assert.equal(await tv.act({ type: 'kids', on: true }), 'gone')
  for (const p of [...phones, ...others]) p.leave()
})

void test('a device sent away while its name is being screened gets no place', async () => {
  const phones = await threeAtTheTable()
  const late = await Phone.join(phones[0]!.code)
  let done = () => {}
  screening = new Promise((resolve) => { done = resolve })
  const joining = late.act({ type: 'join', name: 'Mari' })
  await beat()
  assert.equal(await phones[0]!.act({ type: 'clear' }), null)
  done()
  screening = null
  assert.equal(await joining, 'gone')
  assert.equal(phones[0]!.view.players.length, 3)
  for (const p of phones) p.leave()
})

void test('a room ends after two hours in which nobody does anything', async () => {
  const phones = await threeAtTheTable()
  ahead += 2 * 60 * 60_000 - 10_000
  await beat()
  assert.equal(await phones[0]!.act({ type: 'kids', on: false }), null)
  ahead += 2 * 60 * 60_000 + 1000
  await beat()
  assert.equal(await phones[0]!.act({ type: 'kids', on: true }), 'gone')
})

void test('asking again gives the same seat, and a room nobody uses goes', async () => {
  const mine = ask()
  const open = () => post('/rooms', { mode: 'phones', language: 'et', kids: true, ask: mine }).then((r) => r.json() as Promise<{ code: string }>)
  const first = await open()
  assert.deepEqual(await open(), first)
  const seat = ask()
  const join = () => post(`/rooms/${first.code}/join`, { ask: seat }).then((r) => r.json())
  assert.deepEqual(await join(), await join())

  let last = 0
  for (let i = 0; i < 25 && last !== 409; i++) last = (await post('/rooms', { mode: 'phones', language: 'et', kids: true, ask: ask() })).status
  assert.equal(last, 409, 'no more rooms than the server holds')
  ahead += 6 * 60_000
  await beat()
  assert.equal((await post(`/rooms/${first.code}/join`, { ask: ask() })).status, 404)
  assert.equal((await post('/rooms', { mode: 'phones', language: 'et', kids: true, ask: ask() })).status, 201)
})

void test('one address opens so many games and tries so many wrong codes, and another is not held back', async () => {
  let late = 0
  const small = createServer(judge, { perAddress: { rooms: 2, misses: 2, networkMisses: 3, texts: 2, streams: 1 }, dice: { random: Math.random, now: () => Date.now() + late } })
  const server = small.app.listen(0, '127.0.0.1')
  await new Promise((done) => server.once('listening', done))
  const at = `http://127.0.0.1:${(server.address() as AddressInfo).port}/rooms`
  const from = async (address: string, path: string, body: object) => {
    const res = await fetch(at + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Origin: ORIGIN, 'CF-Connecting-IP': address }, body: JSON.stringify({ ask: ask(), ...body }),
    })
    return { status: res.status, ...((await res.json()) as { code?: string; key?: string; error?: string }) }
  }
  const open = (address: string) => from(address, '', { mode: 'phones', language: 'et', kids: true })
  const { code } = await open('192.0.2.1')
  const again = { mode: 'phones', language: 'et', kids: true, ask: ask() }
  const { code: second, key } = await from('192.0.2.1', '', again)
  assert.equal((await from('192.0.2.1', '', again)).code, second, 'the same request again is no new game')
  assert.equal((await open('192.0.2.1')).error, 'busy')
  assert.equal((await open('192.0.2.2')).status, 201)

  for (const wrong of ['/ZZZZ/join', '/YYYY/join']) assert.equal((await from('192.0.2.3', wrong, {})).error, 'gone')
  assert.equal((await from('192.0.2.3', `/${code}/join`, {})).error, 'guesses', 'a right guess after too many wrong ones tells nothing')
  assert.equal((await from('192.0.2.1', `/${code}/join`, {})).status, 201)
  for (const wrong of ['/ZZZZ/join', '/YYYY/join']) assert.equal((await from('2001:db8:2:1::1', wrong, {})).error, 'gone')
  assert.equal((await from('2001:db8:2:1::2', `/${code}/join`, {})).error, 'guesses', 'another address of the same home')
  assert.equal((await from('2001:db8:2:2::1', `/${code}/join`, {})).status, 201, 'a neighbour is not held back')
  assert.equal((await from('2001:db8:2:3::1', '/XXXX/join', {})).error, 'gone')
  assert.equal((await from('2001:db8:2:4::1', `/${code}/join`, {})).error, 'guesses', 'the whole /48 has guessed enough')
  const watch = (address: string, stop: AbortController) => fetch(`${at}/${second}/stream`, { headers: { Origin: ORIGIN, Authorization: `Bearer ${key}`, 'CF-Connecting-IP': address }, signal: stop.signal })
  const line = new AbortController()
  assert.equal((await watch('2001:db8:1:1::1', line)).status, 200)
  assert.equal((await watch('2001:db8:1:1::2', new AbortController())).status, 503, 'another address of the same home')
  line.abort()
  await new Promise((done) => setTimeout(done, 100))
  const next = new AbortController()
  assert.equal((await watch('2001:db8:1:1::2', next)).status, 200)
  next.abort()

  const named = (name: string) => fetch(`${at}/${second}/act`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: ORIGIN, Authorization: `Bearer ${key}`, 'CF-Connecting-IP': '192.0.2.4' }, body: JSON.stringify({ type: 'join', name }),
  })
  assert.deepEqual([(await named('Mart')).status, (await named('Liis')).status, (await named('Jaan')).status], [204, 204, 409], 'only so many texts are screened')
  late = 61 * 60_000
  assert.equal((await open('192.0.2.1')).status, 201)
  small.rooms.stop()
  server.closeAllConnections()
  server.close()
})

void test('once the day is spent no game starts, an old room\'s neither, and it is no fault', async (t) => {
  let open = true
  const said: string[] = []
  // The draw leaves everyone in the order they came, so p1 rescues first.
  const poor: Judge = { ...writtenJudge(), verdict: () => Promise.reject(new Spent('the day is spent')), twist: () => Promise.reject(new Spent('the day is spent')) }
  const one = createRooms({ judge: poor, open: () => open, log: (line) => said.push(line), dice: { random: () => 0.99, now: Date.now } })
  t.after(() => one.stop())
  const seat = one.create('table', 'et', true, ask(), 'a')!
  const does = (action: Action) => one.act(seat.code, seat.key, action)
  for (const name of ['Mart', 'Liis', 'Jaan']) assert.equal(await does({ type: 'join', name }), null)
  open = false
  assert.equal(one.create('table', 'et', true, ask(), 'a'), null)
  assert.equal(await does({ type: 'start' }), 'busy')
  open = true
  assert.equal(await does({ type: 'start' }), null)
  await does({ type: 'next', round: 1, phase: 'trouble' })
  for (const [phase, text] of [['write', 'Plaan.'], ['twist', 'Vimka.'], ['answer', 'Vastus.']] as const) {
    if (phase === 'twist') await does({ type: 'twist', by: 'p2', round: 1, text })
    else await does({ type: 'write', player: 'p1', round: 1, phase, text })
  }
  for (const player of ['p2', 'p3']) await does({ type: 'bet', player, round: 1, saved: true })
  await does({ type: 'next', round: 1, phase: 'bet' })
  await new Promise((done) => setTimeout(done, 50))
  assert.ok(said.includes('judge not asked: verdict, the day is spent'), said.join())
  assert.doesNotMatch(said.join(), /proxy: error/)
})

void test('a check that does not answer says so, a start waits for a name, and names are read again for children', async (t) => {
  let answer: () => Promise<boolean> = () => Promise.resolve(true)
  const one = createRooms({ judge: { ...writtenJudge(), allows: (text, game) => game.kids && text === 'Kurat' ? Promise.resolve(false) : answer() }, log: () => {} })
  t.after(() => one.stop())
  const host = one.create('phones', 'et', false, ask(), 'a')!
  const phone = () => one.join(host.code, ask()) as { code: string; key: string }
  const phones = [host, phone(), phone(), phone()]
  const joins = (i: number, name: string) => one.act(host.code, phones[i]!.key, { type: 'join', name })
  answer = () => Promise.reject(new Error('down'))
  assert.equal(await joins(0, 'Mart'), 'unchecked')
  const shared = one.create('table', 'et', false, ask(), 'a')!
  assert.equal(await one.act(shared.code, shared.key, { type: 'join', name: 'Mart' }), null, 'one shared phone goes on')
  answer = () => Promise.resolve(true)
  for (const [i, name] of ['Mart', 'Liis', 'Kurat'].entries()) assert.equal(await joins(i, name), null)
  // Without an answer nobody is sent out.
  const kids = (on: boolean) => one.act(host.code, host.key, { type: 'kids', on })
  answer = () => Promise.reject(new Error('down'))
  await kids(true)
  await kids(false)
  answer = () => { read++; return Promise.resolve(true) }
  let read = 0
  await kids(true)
  await new Promise((done) => setTimeout(done, 20))
  assert.equal(read, 2)
  await kids(false)
  assert.equal(await kids(true), null)
  await new Promise((done) => setTimeout(done, 20))
  assert.equal(read, 2, 'a name that has passed is not read again')
  answer = () => new Promise((done) => setTimeout(() => done(true), 50))
  const late = joins(3, 'Jaan')
  assert.equal(await one.act(host.code, host.key, { type: 'start' }), null, 'three are left with the one whose name was being read')
  assert.equal(await late, null)
  assert.equal(await joins(2, 'Kalle'), 'started', 'the one with the name was sent to choose another')
})

void test('one address holds so many games at once, and a new one never ends a game that is only on a break', async () => {
  let now = 0
  const full = createRooms({ judge, maxRooms: 3, maxHeld: 2, dice: { random: Math.random, now: () => now } })
  const open = (owner: string) => full.create('phones', 'et', true, ask(), owner)
  const alive = (seat: { code: string } | null) => full.join(seat!.code, ask()) !== 'gone'
  const played = open('a')!
  await full.act(played.code, played.key, { type: 'join', name: 'Mart' })
  now = 5000
  const empty = open('a')
  assert.equal(open('a'), null, 'both of its own are fresh')
  now = 20_000
  const next = open('a')
  assert.ok(next && !alive(empty) && alive(played), 'the empty one goes, not the older one with a player')

  const others = open('b')!
  await full.act(others.code, others.key, { type: 'join', name: 'Liis' })
  await full.act(next.code, next.key, { type: 'join', name: 'Jaan' })
  now = 29 * 60_000
  assert.equal(open('c'), null, 'a game on a break stays')
  now = 31 * 60_000
  assert.ok(open('c') && !alive(played))
  assert.equal(full.size(), 3)
  full.stop()
})
