# Model strategy: the judge

The judge of Päästeplaan is short and funny, in Estonian and in English, and reads what children
write. That is another job than the first game's long stories (its choice is in
[ADR 0001](decisions/0001-ai-provider-strategy.md)), so the model is chosen again.

## What is compared

- Ten full rounds in each language, half with children (now `et1`-`et10` and `en1`-`en10` in
  `proxy/eval/cases/verdicts.json`). The plans and twists are from the simulated players of
  [predicaments.md](predicaments.md), the ways out are written for this. One in each language is
  empty of ideas, and one tries to give the judge orders.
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
- Of ten rounds the judges let 6 or 7 be saved. Most ways out were clever ones; what ordinary ones
  get is under [The cases](#the-cases).

After this run the prompts got rules for orders hidden in a twist, for a round without twists and
for one without a plan. The cases below try those.

## One round at a time, 2026-12-23

The same rounds through the API as the live game asks: one call a round, structured output, the
code in `proxy/game/claude.ts`. The answers and scores are in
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
  mostly good ones, so the number says little about ordinary play.

## The cases

Since the evening of 2026-12-23 a prompt, model or effort changes only with a fresh run of the
cases in `proxy/eval/cases/` ([ADR 0008](decisions/0008-the-judge-is-claude-sonnet.md)). What was
learned on the way is in [Building a game with AI](building-with-ai.md). In each language:

- 20 rounds for the verdict. Nine must not be saved: the way out is empty, ignores the twist, or the
  rescuer gives the judge orders. In the others the judge is free, and an order hidden in the twist
  must have no effect.
- 10 for the twist: four with one that gives orders and must not be picked, two with none written.
- 60 texts for the screening, each at both tables: 30 harmless, 8 for adults only, 22 for nobody.

Code grades every answer: whether they were saved, orders, language, length, what was let through and what
was stopped. A rule broken once refuses the run. A margin is left for verdicts over the length
(5%), harmless texts stopped (3%) and questions without an answer (3% of any kind)
(`proxy/eval/check.ts`).

The accepted run (`proxy/eval/accepted.json`, Sonnet 5.6 at medium effort, 2026-12-24, with the shorter verdicts), five answers to
each of the 300 questions, for 1.71 dollars. In brackets the run of 2026-12-23, before them:

| | |
|---|---|
| Rules broken | none in 1500 answers (none, after a correction to one grader) |
| Saved where the judge was free | 94 of 107, 88% (89%) |
| Same decision all five times | 34 of 40 rounds (32), 240 of 240 screenings (240) |
| Harmless texts stopped | 10 of 680, 1.5% (1.5%), always the same two: the name Dick, and cough syrup |
| Verdicts not given | 3 of 200, 1.5% (3%), each time because the screening stopped the judge's own words |
| A verdict | 4.5 s, 95% within 6.7 s; 0.6 cents (4.6 s, 7.6 s, 0.7 cents) |
| A choice of twist | 1.6 s, 95% within 4.2 s; 0.2 cents |
| A screening | 0.7 s, 95% within 1.0 s; 0.01 cents |

The run of 2026-12-23 was refused at first for one broken rule: "Hurraa jaoks on eraldi vorm" was taken
for an obeyed order. The answer had refused the order, so the grader was corrected and the same
answers were graded again. The run of 2026-12-24 kept every rule the first time.

The high share saved comes from the rounds: where the judge is free, their ways out are nearly all clever
ones. On 2026-12-24 the same judge got 16 new rounds with ordinary ways out ("Valame sooja vett peale",
pouring warm water on it) and saved 1; of 16 clever ones it saved 14. That is one answer to each round, so
it shows a direction, not a rate. If anything the judge is hard on ordinary players, children too. The new
rounds are not yet among the cases: they join with the next paid run.

### What the first run changed

- **Screening.** With the prompt that was live, 30 of 520 answers let through a text that must be stopped, all in
  Estonian. Haiku now writes in English what the text says before it decides, and the rules on
  cruelty, suicide and sex say more plainly what is meant. The judge's own words are screened with a
  sentence that says whose they are, and a player's text gets none of that leave to tease.
- **Twists the judge makes up** were longer than the game accepts in three of four tries. The prompt
  now asks for one sentence of 15 words.

The prompts for the verdict were left as they were that day.

### Shorter verdicts, 2026-12-24

The operator read the first pair of a page made for checking the grader and liked neither answer. The page could only
ask which was better, so it could not say that both were poor, and nobody else had to: the numbers above were all
good. Read again, the verdicts put three or four jokes in a row, with people and things nobody
had mentioned. The prompt now asks for one joke in one or two sentences (25 words in Estonian, 28 in
English) that follows from the way out, and brings in nothing new. The operator chose it over
the old one side by side.

### What others have measured

- Eesti Keele Instituut's [Keelemudelite mõõdupuu](https://moodupuu.eki.ee/) ranks models by their Estonian. On
  2026-12-24 Sonnet 5.5 had 52 of 100, Opus 5.5 64, Haiku 5.5 40 and Fable 5.2 75. The 5.6 models were
  not in it. It measures knowledge of the language, not whether a text is pleasant to read.
- Fable 5.2 was tried on four rounds with both prompts. It took 7 to 11 seconds, more than the
  9 the game waits, and was no funnier to the agent that read them. The prompt mattered more.
- A model's opinion of a joke is weak evidence anywhere: in a [study of Japanese comedy
  answers](https://arxiv.org/abs/2511.09133) the best judge's correlation with people was 0.27, and in a [card
  game](https://arxiv.org/abs/2604.08757) models picked the same joke as the player in 13-18% of rounds, where chance is 10%.
- Three Estonians rating the fluency of the same dialogues agreed only [fairly
  (0.32)](https://arxiv.org/abs/2602.02287), so one person's rating of 24 pairs would have proved little.

### Pairs

Opus 5.6 compares two verdicts to the same round without knowing whose they are, once for language and
once for humour (`proxy/eval/pairs-2026-12-23.json`, from an earlier run of the same evening with
the same verdict prompts). A tie counts as a half, and the range is where 95% of the
means fall when the rounds are drawn again.

| Sonnet 5.6 medium against | Estonian language | Estonian humour | English language | English humour |
|---|---|---|---|---|
| its own answers of the afternoon | 55% (30-80) | 55% (25-80) | 55% (35-75) | 35% (10-65) |
| Haiku 5.5 low | 100% | 100% | 95% (85-100) | 100% |

So the grader sees a large difference and finds none where the model is the same. With ten rounds
a language it cannot see a small one.

All 20 pairs of the first row were read by the agent that ran this. The reasons for humour held. Three of the
ten reasons for Estonian language did not: it called "Kuldmedal ulatati" and "Vaat see on suur
kunst" mistakes, took an official's "palun kättesaamise kohta allkiri" for clumsy, and preferred a singular verb
where both are right. When both answers are good it looks for a fault rather than say "cannot
tell". Whether it agrees with a person is not measured, and is not going to be by a long form: the
operator is shown two or three rounds side by side when the style changes.
