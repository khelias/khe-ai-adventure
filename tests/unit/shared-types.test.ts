import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

// The page takes types from the server's code; a value would pull the server into the bundle, and
// the web image is built without it.
void test('the page takes only types from proxy/game/types', () => {
  const files = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f))
  for (const file of files) {
    for (const line of readFileSync(`src/${file}`, 'utf8').split('\n')) {
      if (/from '.*proxy\//.test(line)) assert.match(line, /^import type .* from '(\.\.\/)+proxy\/game\/types'$/, `src/${file}`)
    }
  }
})
