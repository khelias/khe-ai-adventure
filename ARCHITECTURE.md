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

With a phone each every phase has a clock, so nobody who leaves holds the table. What is typed
when it runs out is sent, and the phase waits while a text sent in time is being screened.

## The judge

`judge.ts` says what a judge does: whether a text may be shown, which twist it picks and how it
decides. The rooms know nothing more, so the tests play with a made-up one. The written judge
needs no AI and speaks when the other fails or takes over 30 s. It is the only one so far.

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
  and tries 60 wrong codes an hour (`addresses.ts`). Past the room limits a new game takes
  the place of an empty room, or of a game no phone has looked at for half an hour.

What does not hold: the origin can be forged by a script, the limits are counters in memory, and
somebody with many addresses can still guess a code in hours.
Texts are not screened yet: whoever has a room's code reads what the others in it write.

## Deployment

A push to `main` builds, scans and publishes both images; CI moves their pins in khe-homelab,
and that merge deploys them
([estate ADR-008](https://github.com/khelias/khe-architecture/blob/main/decisions/008-container-images.md)).
Details and the way back are in [AGENTS.md](AGENTS.md) "Deployment".
