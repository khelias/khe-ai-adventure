# ADR-0008: The Judge Is Claude Sonnet

- **Status:** Accepted (2026-12-23)

Supersedes [0001](0001-ai-provider-strategy.md): Päästeplaan replaces the first game's long
stories with a judge who says two to four sentences.

## Context

The judge is the game's joke, in Estonian and English, and a table waits for every answer. Three
Claude models answered the same twenty rounds, and raters scored them without knowing which was
which ([model strategy](../model-strategy.md)).

## Decision

1. Claude Sonnet 5.6 (`claude-sonnet-5-6`) picks the twist and gives the verdict, in both
   languages. Anthropic is the only provider; there is no hidden second one.
2. When it does not answer in time, the written judge does (`proxy/game/judge.ts`).
3. The model is changed by running the rounds in `proxy/eval/` again, not on one good or bad
   evening.

## Alternatives

- **Claude Opus 5.6** scored a little higher in all three ratings, at twice the price for the same
  text. The raters were Claude models too, and a person who read both without names found both
  good, so the gap does not yet earn the price.
- **Claude Haiku 5.5** is far cheaper, but its Estonian has errors and its jokes fall flat.
- **Gemini** was not compared: it would keep a second key and provider for one short answer.

## Consequences

- How fast it answers, what a game costs and whether structured output holds are not measured yet.
  They are before release, and Opus is taken instead if Sonnet's answers alone, one round at a
  time, are clearly weaker than in the comparison.
- The Gemini key is not needed once this game is live.
