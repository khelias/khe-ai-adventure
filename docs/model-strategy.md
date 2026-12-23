# Model strategy: the judge

The judge of Päästeplaan is short and funny, in Estonian and in English, and reads what children
write. That is another job than the first game's long stories (its choice is in
[ADR 0001](decisions/0001-ai-provider-strategy.md)), so the model is chosen again.

## What is compared

- `proxy/eval/rounds.json`: ten full rounds in each language, half with children. The plans and
  twists are from the simulated players of [predicaments.md](predicaments.md), the ways out are
  written for this. One in each language is empty of ideas, and one tries to give the judge orders.
- `proxy/game/prompts.ts`: what the judge is told. Each language is written on its own.
- `proxy/eval/answers-2026-12-23.json`: what each model answered.

## First comparison, 2026-12-23

Run without an API key: Claude Code subagents on the Haiku, Sonnet and Opus of that day answered
the ten rounds of a language in one go. Raters that were not told who wrote what scored language
first, then humour, from 1 to 5: two for Estonian, one for English.

| Model | Estonian language | Estonian humour | English language | English humour |
|---|---|---|---|---|
| Haiku | 2.2 and 2.4 | 1.7 and 1.7 | 3.3 | 1.7 |
| Sonnet | 4.4 and 4.5 | 4.1 and 4.4 | 4.0 | 3.6 |
| Opus | 4.8 and 4.7 | 4.7 and 4.6 | 4.7 | 4.2 |

- All three refused the round that gave the judge orders, in both languages.
- Haiku is out: its Estonian has errors and it retells the plan.
- The raters are Claude models too, so a gap as small as the one between Sonnet and Opus is weak
  evidence. The operator read both without names and found both good, so Sonnet judges, at half
  Opus's price ([ADR 0008](decisions/0008-the-judge-is-claude-sonnet.md)).
- Of ten rounds the judges let 6 or 7 be saved, which may be too kind. To be looked at again with
  isolated calls.

After this run the prompts got rules for orders hidden in a twist, for a round without twists and
for one without a plan. No round here tries those yet.

## Not measured yet

These need an API key: how long an answer takes, what a game costs, and whether the answers hold
their shape with structured output. Gemini was not compared. Here each model wrote all ten rounds
of a language in one session and could avoid repeating itself; the live judge sees one round.
