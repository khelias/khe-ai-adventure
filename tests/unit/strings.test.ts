import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CODE_LENGTH as CODE, MAX_NAME, MAX_PLAYERS, MAX_TEXT, MIN_PLAYERS } from '../../proxy/game/types.ts'
import { CODE_LENGTH, FEWEST, MAX_NAME_LENGTH, MAX_TEXT_LENGTH, MOST } from '../../src/limits'
import { STRINGS } from '../../src/strings'

void test('the page and the server count alike', () => {
  assert.deepEqual([MAX_TEXT_LENGTH, MAX_NAME_LENGTH, CODE_LENGTH, FEWEST, MOST], [MAX_TEXT, MAX_NAME, CODE, MIN_PLAYERS, MAX_PLAYERS])
})

void test('no string is empty in either language, and none is the same in both by accident', () => {
  const flat = (o: object): [string, string][] => Object.entries(o).flatMap(([key, value]): [string, string][] =>
    typeof value === 'function' ? [[key, String((value as (x: unknown) => unknown)('X'))]]
      : typeof value === 'object' ? flat(value as object).map(([k, v]) => [`${key}.${k}`, v])
        : [[key, String(value)]])
  const et = flat(STRINGS.et), en = new Map(flat(STRINGS.en))
  for (const [key, value] of et) {
    assert.ok(value.trim() && en.get(key)?.trim(), key)
    if (key !== 'points') assert.notEqual(value, en.get(key), key)
  }
})
