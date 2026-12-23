import type { Game } from './engine.ts'
import type { Language, Verdict } from './types.ts'

// The one who picks a twist and decides. The rooms know only this, so a test plays without an AI.
// `owner` is the address the room was opened from, for whoever pays for the answers.
export interface Judge {
  // Whether a name or a text may be shown to the others.
  allows(text: string, game: Game, owner?: string): Promise<boolean>
  twist(game: Game, owner?: string): Promise<{ text: string; by: string | null }>
  verdict(game: Game, owner?: string): Promise<Verdict>
}

// Not a fault: the AI has cost what it may today.
export class Spent extends Error {}

const TEXTS: Record<Language, { twist: string; saved: string; lost: string }> = {
  et: {
    twist: 'Kõik läks täpselt vastupidi.',
    saved: 'Kuulasin ära ja olen nõus. Seekord pääsesite.',
    lost: 'Kuulasin ära ja ei usu sõnagi. Seekord ei pääsenud.',
  },
  en: {
    twist: 'It all went exactly the other way.',
    saved: "I've heard you out and I agree. You're off the hook this time.",
    lost: "I've heard you out and I don't believe a word. No luck this time.",
  },
}

// Plays without an AI: in the tests, and when the real judge does not answer.
export function writtenJudge(random: () => number = Math.random): Judge {
  return {
    allows: () => Promise.resolve(true),
    twist(game) {
      const all = [...game.round!.twists]
      const one = all[Math.floor(random() * all.length)]
      return Promise.resolve(one ? { by: one[0], text: one[1] } : { by: null, text: TEXTS[game.language].twist })
    },
    verdict(game) {
      const { plan, wayOut } = game.round!
      const saved = Boolean(plan && wayOut) && random() < 0.5
      return Promise.resolve({ saved, text: TEXTS[game.language][saved ? 'saved' : 'lost'], laugh: 1 + Math.floor(random() * 3) })
    },
  }
}
