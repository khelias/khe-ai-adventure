# ADR-0008: The Judge Is Claude Sonnet

- **Status:** Accepted (2026-12-23)

Supersedes [0001](0001-ai-provider-strategy.md): Päästeplaan replaces the first game's long
stories with a judge who says two to four sentences.

## Context

The judge is the game's joke, in Estonian and English, and a table waits for every answer. Three
Claude models answered the same twenty rounds, and raters scored them without knowing which was
which ([model strategy](../model-strategy.md)).

## Decision

1. Claude Sonnet 5.6 (`claude-sonnet-5-6`) at medium effort picks the twist and gives the verdict, in both
   languages. Anthropic is the only provider; there is no hidden second one.
2. When it does not answer in time, the written judge does (`proxy/game/judge.ts`).
3. Claude Haiku 5.5 reads every name and text before the others see it. When it does not answer,
   the text stays hidden and the player writes again.
4. The model, its effort and the prompts change only with a fresh run of the cases in
   `proxy/eval/` that keeps their bounds, not on one good or bad evening (prompts since
   2026-12-23). The run is made by hand and its answers are committed (`accepted.json`); CI holds
   no key, and checks for free that they were given to what the code sends now. An update of the
   provider's library merges without one. Scores for language and humour block nothing.

## Alternatives

- **Claude Opus 5.6** scored a little higher when each model wrote ten rounds in one go. One round
  at a time, as the game asks, it scored below Sonnet with all three raters, at a higher price.
- **Claude Haiku 5.5** is far cheaper, but its Estonian has errors and its jokes fall flat.
- **Gemini** was not compared: it would keep a second key and provider for one short answer.

## Consequences

- A verdict takes about 5 s and a game of six players costs about 7 cents. The server stops new
  games when a day has cost 3 dollars (`JUDGE_DOLLARS_PER_DAY`).
- What the players write goes to Anthropic, so the start screen and the games' privacy page say so.
- The Gemini key is not needed once this game is live.
