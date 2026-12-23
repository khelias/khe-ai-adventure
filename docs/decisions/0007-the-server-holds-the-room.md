# ADR-0007: The Server Holds the Room and Asks the AI

- **Status:** Accepted (2026-12-23)

Supersedes [0002](0002-proxy-and-schema-guard.md), [0003](0003-client-owned-game-state.md),
[0004](0004-special-abilities-as-separate-action.md), [0005](0005-pass-the-phone-secrets.md) and
[0006](0006-client-supplied-system-prompt.md): Päästeplaan replaces the first game.

## Context

Päästeplaan is played with a phone each and a TV, or with one phone passed round. Several
devices need one shared state, and a secret twist or bet must not reach another player's phone.
In the first game the browser held the state and wrote the prompts, which the proxy could only
fence in with schema hashes, a signature and budgets.

## Decision

1. The server holds the room in memory (`proxy/game/`) and is the only one that asks the AI.
   The browser sends names, short texts and taps, never a prompt.
2. The rules are plain code without a network or an AI (`engine.ts`). What a device may know is
   cut on the server (`viewFor`), never hidden by the browser.
3. A device is not a player. It holds none (a TV), one, or several (a shared phone).
4. The room reaches a device as an event stream read with `fetch`, and a device answers with
   `POST`. Each message is the device's whole view, so a phone that was away needs no catching up.
   A device's key goes in a header, not in the address or a log.
5. Every tap names the round and the phase it is for, so a repeated or late one does nothing and
   a request may be sent again after a 429, a 503 or a lost answer.
6. Rooms end after two idle hours, one nobody sat down in after five minutes, and a deploy ends them. The phones say so.
7. What stays from before: provider keys only on the server, the origin check, and usage budgets.

## Alternatives

- **Colyseus** (rooms and reconnection over WebSocket) was installed and measured, not played
  through the list below: 144 packages, 40 KB gzipped in the browser against under 2 KB, and an
  upgrade rule in both nginx layers. Its state sync would go unused, since each device gets a view of
  its own.
- **`EventSource`** closes for good on any answer but 200, so a single 429 would end the game,
  and it cannot send a header.

## Checked

Through the live games nginx config, in Chromium and WebKit: joining by code, one 429 on the
stream and on an action, a line dead for two minutes, and a server restart. A dead line is not
the same as a locked iPhone; that is checked on a real one before release.

## Consequences

- One server process. A second one would need shared rooms.
- A family at one table is one address, so nginx lets an address send five requests a second
  and 40 at once (khe-homelab `services/apps/games/nginx.conf`).
- A deploy in the middle of an evening ends the game.
