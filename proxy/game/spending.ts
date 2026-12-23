import type { Asked } from './claude.ts'

const DAY = 24 * 60 * 60_000

// Dollars for a million tokens in and out. A model that is not here counts as the dearest.
const PRICES: Record<string, [number, number]> = {
  'claude-haiku-5-5': [0.1, 0.5],
  'claude-sonnet-5-6': [2, 10],
  'claude-opus-5-6': [4, 20],
}
const DEAREST: [number, number] = [4, 20]
// One that never answered says nothing about its tokens and may still be on the bill, twice when it was
// tried again: what two of the longest answers cost.
const FAILED = { judge: 0.05, screen: 0.002 }

export function costOf({ what, model, input, output, failed, free }: Asked): number {
  if (free) return 0
  if (failed && input + output === 0) return what === 'screen' ? FAILED.screen : FAILED.judge
  const [into, out] = PRICES[model] ?? DEAREST
  return (input * into + output * out) / 1_000_000
}

// What the AI may cost in a day, in all and for the games of one address, so that nobody uses up
// everybody's day alone. In memory, so a restart begins a new day; the credit bought at the
// provider is the real end.
export function createSpending(perDay: number, perOwner = perDay / 3, now: () => number = Date.now) {
  let until = 0
  let all = 0
  const owners = new Map<string, number>()
  function today() {
    if (until > now()) return
    until = now() + DAY
    all = 0
    owners.clear()
  }
  return {
    add(dollars: number, owner = '') {
      today()
      all += dollars
      owners.set(owner, (owners.get(owner) ?? 0) + dollars)
    },
    // Past the limit no game starts and the judge is not asked. Texts are screened for longer, so
    // the games under way can be played to the end.
    left: (what: Asked['what'], owner = '') => {
      today()
      const more = what === 'screen' ? 1.5 : 1
      return all < perDay * more && (owners.get(owner) ?? 0) < perOwner * more
    },
  }
}
