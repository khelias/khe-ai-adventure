import { SCREEN, type Asked } from '../game/claude.ts'
import { costOf } from '../game/spending.ts'

// Dollars that one run may cost. It is not started past this, and stops when it gets there.
export const MOST = 5

// Tokens in and out of one call as the live game has them; more effort thinks longer.
const TYPICAL: Record<Asked['what'], [number, number]> = { verdict: [1150, 620], twist: [600, 180], screen: [500, 40] }

export function expected(what: Asked['what'], model: string, effort: string): number {
  const [input, output] = TYPICAL[what]
  const more = what !== 'screen' && effort === 'high' ? 2 : 1
  return costOf({ what, model: what === 'screen' ? SCREEN : model, ms: 0, input, output: output * more })
}

export function announce(dollars: number, what: string): void {
  console.log(`${what}: about ${dollars.toFixed(2)} dollars`)
  if (dollars > MOST) throw new Error(`over ${MOST} dollars, not started`)
}
