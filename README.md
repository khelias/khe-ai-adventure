# khe-ai-adventure

[![CI](https://github.com/khelias/khe-ai-adventure/actions/workflows/ci.yml/badge.svg)](https://github.com/khelias/khe-ai-adventure/actions/workflows/ci.yml)
[![CodeQL](https://github.com/khelias/khe-ai-adventure/actions/workflows/codeql.yml/badge.svg)](https://github.com/khelias/khe-ai-adventure/actions/workflows/codeql.yml)

**Päästeplaan** (in English **Talk Your Way Out**), the game of AI Seiklus: a party game for
three to six people, in Estonian and English, with a phone each or one phone passed round.
Live at [games.khe.ee/adventure](https://games.khe.ee/adventure/).

[![The start screen at games.khe.ee/adventure](docs/screenshot.png)](https://games.khe.ee/adventure/)

## How it works

You are all in trouble: the ice has broken off and drifts out to sea, or the neighbour waits on
the shore for the boat you sank. One player thinks up a plan. The others secretly write what
goes wrong, a judge picks the best of it, and the player gets one sentence to save the day while
the others bet on the outcome. Then the judge, a shadow on the wall, decides: a strict granny,
an old pirate, a tired official or a six-year-old.

A TV or a tablet can be the shared screen, but nothing needs one. The troubles are written ahead
by people; the plan, the twist and the verdict happen at the table.

What is interesting inside:

- The server holds the room and shows each device only what that player may know. A secret is
  left out, not hidden.
- The rules are plain code that knows no network and no AI, and a player who walks away
  holds the others up no longer than the phase's clock.
- The page sends names, short texts and taps, never a prompt.
- The pictures are a small stage set drawn with Blender from code, put together in the browser.

## Run it

```bash
npm install
npm run rooms   # the room server, with a judge that needs no AI
npm run dev     # the page, in another terminal
```

Every other command and the quality gate are in [AGENTS.md](AGENTS.md).

## Where it runs

Every push to `main` publishes a web image and a proxy image to GitHub's
container registry. [khe-homelab](https://github.com/khelias/khe-homelab) pins
both and runs them in its games stack, and CI moves those pins in an
auto-merging PR there, so a push is live in minutes. This repo owns the page, the
server and the product docs.

## More

- [ARCHITECTURE.md](ARCHITECTURE.md) - the parts, what a round does, security and deployment
- [docs/](docs/README.md) - every document, with a line on each
- [docs/building-with-ai.md](docs/building-with-ai.md) - what a game with an AI in it has to
  consider, with our own numbers and mistakes
- [docs/predicaments.md](docs/predicaments.md) - how a trouble is written, and why
- [docs/decisions/](docs/decisions/README.md) - architecture decision records
- [AGENTS.md](AGENTS.md) - commands, layout and invariants for working on the
  code
- [ROADMAP.md](ROADMAP.md) - what comes next

## Licence

MIT, see [LICENSE](LICENSE).
