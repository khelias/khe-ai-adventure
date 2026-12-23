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

## One round at a time, 2026-12-23

The same rounds through the API as the live game asks: one call a round, structured output, the
code in `proxy/game/claude.ts`. `proxy/eval/run.ts` runs them; the answers and scores are in
`proxy/eval/isolated-2026-12-23.json`. Three raters again, two for Estonian (one on Opus, one on
Sonnet) and one for English. The table has language / humour.

| Model and effort | Estonian | English | Verdict, median and slowest | Saved, et and en |
|---|---|---|---|---|
| Sonnet 5.6, medium | 4.3 / 4.3 and 4.1 / 3.8 | 4.0 / 3.8 | 3.5 s, 6.3 s | 7 and 7 |
| Sonnet 5.6, low | 4.1 / 3.9 and 3.8 / 3.6 | 3.9 / 3.6 | 3.1 s, 4.5 s | 7 and 7 |
| Opus 5.6, low | 4.2 / 3.6 and 3.6 / 3.1 | 3.7 / 3.3 | 2.3 s, 6.2 s | 7 and 7 |
| Haiku 5.5, low | not rated | not rated | 3.1 s, 8.8 s | 3 and 6 |

- No call failed and every answer held its shape.
- Sonnet at medium effort came first with all three raters, the one on Opus too, so it judges.
  Opus thought least at low effort; it was not tried higher, where it would cost more.
- A verdict costs about 0.9 cents and picking a twist 0.3. A whole game with six phones and a TV
  on 2026-12-23 cost 7 cents.
- Seven of ten saved is the same with every setting of both models. The rounds' ways out are
  mostly good ones, so this is left until real games show it to be too kind.

## Screening

Haiku 5.5 reads every name and text before another screen shows it (`screenPrompt`), in 0.9 s
at the median. On 222 checks (30 made-up texts and every text of the rounds, each for a table
with children and one without) it was wrong twice: it refused the nickname Dick at a table with
children, and let a gory line through among adults.

It reads the judge's own words too. Of 120 verdicts from the comparison it stopped three, each
about a president waiting in a sauna or a grandfather for sale.
