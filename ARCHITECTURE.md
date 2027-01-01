# Architecture

AI Seiklus is a page and a small server. The server holds the room: who plays, what they wrote,
whose turn it is. The page shows one device's part of it. Why it is so is in
[ADR 0007](docs/decisions/0007-the-server-holds-the-room.md).

## The parts

| Part | What it does |
|---|---|
| Cloudflare and its tunnel | DNS, TLS, the way to the home server |
| games nginx (khe-homelab) | passes `/adventure/*` to the web image and `/adventure/api/*` to the server, limits requests per visitor |
| web image | the built page, its service worker and pictures |
| server image (`proxy/`) | rooms, rules, the judge; the only part that may call an AI |

## A room

A room is made by one device and joined by others with a four-letter code. A device holds no
player (a TV), one, or several (a shared phone), and has a key of its own.

1. The device opens an event stream with its key. The server sends it its own view of the room
   at once and after every change, and a line every 25 s so that a dead connection is noticed.
2. The device sends what its player does with `POST`. The answer says only whether it counted.
3. A phone that was locked, reloaded or offline opens the stream again and gets the present view.

Rooms live in memory. One ends after two idle hours, one nobody sat down in after five minutes,
and all of them when the server restarts; the phones then say that the game is over.

## A round

| Phase | A phone each | One phone passed round |
|---|---|---|
| trouble | everyone reads it | read aloud |
| write | the plan and the twists, at once and in secret | the plan |
| picking / twist | the judge picks a twist | the table writes down the best one and whose it was |
| answer | one sentence to get out; the others bet in secret | one sentence to get out |
| reveal / bet | the bets are shown at once | pawns are moved in the open |
| judging, verdict | the judge decides, points are given | the same |

With a phone each every phase has a clock, so nobody who leaves holds the table. A phase ends
sooner when everyone still here is done, but the rescuer, whose phone may have locked while they
think, has the whole clock for the plan and the way out unless they chose to leave the game. What is
typed when it runs out is sent, and the phase waits while a text sent in time is being screened.

## The judge

`judge.ts` says what a judge does: whether a text may be shown, which twist it picks and how it
decides. The rooms know nothing more, so the tests play with a made-up one. The written judge
needs no AI and speaks when the other fails or takes over 30 s, and always on a development
server without `ANTHROPIC_API_KEY`. It lets every text through, so in production the server does
not start without the key.

`claude.ts` is the AI ([ADR 0008](docs/decisions/0008-the-judge-is-claude-sonnet.md)). It is told
the predicament, the plan, the twist and the way out, never a player's name. A single twist is
taken without asking, and a round where nobody wrote anything is judged without it. A twist it
makes up itself and every verdict are screened like a player's text, since players may talk it
into saying what they could not write; the screening is told whose words it reads. An answer that is cut short, refused or not in its
shape counts as no answer.

## The picture

A screen is layers: a room with or without a judge's shadow, a place on the table, the pawns,
and for some places a front that covers the pawns behind it. `art/pack.py` writes the pictures
and where everything stands (`src/table/layers.json`); `src/table/Table.tsx` puts them together.

## Security

- Provider keys stay on the server.
- A device sees only what its players may know (`viewFor`).
- A seat is a random 24-byte key, sent in a header, so it is in no address and no log.
- Requests come from the game's own page (origin check), are at most 4 KB, and only the known
  actions with the right fields are read.
- A name or a text is one line without control characters, shown as text and never as HTML.
- The number of rooms, devices in a room and streams of a device is bounded. One address, an
  IPv6 /64 counting as one, holds at most 10 rooms and 80 streams at once, and opens 40 rooms
  and tries 60 wrong codes an hour; a whole /48 tries 600 (`addresses.ts`). Past the room limits a new game takes
  the place of an empty room, or of a game no phone has looked at for half an hour.
- A name or a text is shown to the others only after a small model has read it and let it
  through. No answer means no, except on one shared phone, where no other screen gets the text and
  the game would stand still. When the children's switch is turned on, the names are read again.
- The AI has a price limit a day (`spending.ts`, `JUDGE_DOLLARS_PER_DAY`, 3 by default), and the
  games opened from one address a third of it. Past it no game starts, and those under way get
  the written judge. One address sends at most 600 texts an hour.
- The log has what was asked, how long it took and what it cost, never what a player wrote.

What does not hold: the origin can be forged by a script, the limits are counters in memory, and
somebody with many addresses can still guess a code in hours.
The screening is a small model's judgement, so a nasty text can now and then get through; how often is
in [model strategy](docs/model-strategy.md#the-cases).

## Deployment

A push to `main` builds, scans and publishes both images; CI moves their pins in khe-homelab,
and that merge deploys them
([estate ADR-008](https://github.com/khelias/khe-architecture/blob/main/decisions/008-container-images.md)).
Details and the way back are in [AGENTS.md](AGENTS.md) "Deployment".
