import assert from 'node:assert/strict'
import { test } from 'node:test'
import { NO_NAMES, nextNames, type NameEvent } from '../../src/room/useNames'

const after = (...events: NameEvent[]) => events.reduce(nextNames, NO_NAMES)
const typed = (text: string): NameEvent => ({ type: 'typed', text })
const sent = (name: string): NameEvent => ({ type: 'sent', name })

void test('two names refused while a third is typed are both told, and the third stays', () => {
  const now = after(typed('A'), sent('A'), typed('B'), sent('B'), typed('C'),
    { type: 'answered', name: 'A', outcome: 'blocked' }, { type: 'answered', name: 'B', outcome: 'offline' })
  assert.equal(now.text, 'C')
  assert.deepEqual(now.waiting, [])
  assert.deepEqual(now.refused, [{ name: 'A', outcome: 'blocked' }, { name: 'B', outcome: 'offline' }])
})

void test('the first change to a name that came back takes its refusal away, and keeps another name\'s', () => {
  const back = after(typed('A'), sent('A'), typed('B'), sent('B'),
    { type: 'answered', name: 'A', outcome: 'taken' }, { type: 'answered', name: 'B', outcome: 'full' })
  assert.equal(back.text, 'A')
  assert.deepEqual(nextNames(back, typed('Aa')).refused, [{ name: 'B', outcome: 'full' }])
})

void test('a next name typed over one that came back keeps the refusal', () => {
  const back = after(typed('Mari'), sent('Mari'), { type: 'answered', name: 'Mari', outcome: 'taken' })
  assert.deepEqual(nextNames(back, typed('K')).refused, [{ name: 'Mari', outcome: 'taken' }])
  // A keyboard's suggestion comes as a whole word.
  assert.deepEqual(nextNames(back, typed('Liisbet')).refused, [{ name: 'Mari', outcome: 'taken' }])
  assert.deepEqual(nextNames(back, typed('Mar')).refused, [])
  assert.deepEqual(nextNames(back, typed('')).refused, [])
})

void test('a name written again while it was on its way is put away when it is in', () => {
  const twice = after(typed('Mari'), sent('Mari'), typed('Mari'), { type: 'doubled', name: 'Mari' })
  assert.deepEqual(twice.refused, [{ name: 'Mari', outcome: 'taken' }])
  assert.deepEqual(nextNames(twice, { type: 'answered', name: 'Mari', outcome: null }), NO_NAMES)
  // The same letters on the way to a longer name stay.
  assert.equal(after(typed('Mari'), sent('Mari'), typed('Mari'), { type: 'answered', name: 'Mari', outcome: null }).text, 'Mari')
})

void test('the field is done with a name that is sent, and wanted again by the next letter', () => {
  const one = after({ type: 'opened' }, typed('A'), sent('A'))
  assert.equal(one.open, false)
  // Also once the letter is wiped out.
  assert.equal(after({ type: 'opened' }, typed('A'), sent('A'), typed('B'), typed('')).open, true)
})
