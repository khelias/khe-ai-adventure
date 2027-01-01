# khe-ai-adventure

Workspace-wide rules (push, review, docs, estate ADRs) are in [khe-workspace
`AGENTS.md`](https://github.com/khelias/khe-workspace/blob/main/AGENTS.md).

AI Seiklus: the party game Päästeplaan (in English Talk Your Way Out) for 3-6 people, with a
phone each and a TV if there is one, or with one phone passed round. Live at
games.khe.ee/adventure. This repo owns the page, the room server, the judge's prompts and the
product docs; infrastructure is in `khe-homelab`.

## Stack

- Page (`src/`): React 19, Vite 8, plain CSS in `src/index.css`, `uqr` for the QR code.
  Playwright for browser tests, `tsx` for unit tests. Node 26 (`.nvmrc`).
- TypeScript is two packages on purpose: `@typescript/native` (TS 7)
  supplies `tsc`, and `typescript` is aliased to `@typescript/typescript6`
  because typescript-eslint does not support TS 7 yet. A plain Renovate bump
  of `typescript` to 7 breaks lint.
- Room server (`proxy/`, own `package.json`): Express 5, TypeScript in `proxy/game/` run by Node
  itself (type stripping, so `erasableSyntaxOnly` and imports with `.ts`), shipped as a
  multi-stage `node:26-alpine` image whose runtime stage has no npm.
- The page imports types from `proxy/game/types.ts` and nothing else from the server
  (`tests/unit/shared-types.test.ts`); the web image is built with that one file of `proxy/`
  (`.dockerignore`). The numbers both need are in `src/limits.ts`, held equal by a test.
- Web image (`web/`, build context the repo root): the Vite build served by
  `nginx-unprivileged` on 8080 under `/adventure/`.
- Installed app
  ([estate ADR-041](https://github.com/khelias/khe-architecture/blob/main/decisions/041-installed-apps-stay-on-their-paths-with-a-worker-each.md)):
  `public/manifest.webmanifest`, the icons rendered from `public/icon.svg`
  with `rsvg-convert` (the maskable one at 80% scale on the same violet), and
  the worker `src/sw.ts`, which `build/sw.ts` compiles into `sw.js` with the
  shell's file list. Its cache prefix is `adventure-shell-`;
  `/adventure/api/` stays outside it, and a new worker waits for every window
  to close, so a running game is never reloaded. Offline the app opens with a
  notice; nothing plays without a network.
  It opens in Estonian, in a tab and installed, until a language is chosen
  ([khe-sites ADR-001](https://github.com/khelias/khe-sites/blob/main/docs/decisions/001-khe-ee-pages-are-one-static-page-per-language.md) point 8).
- Font: Familjen Grotesk, the family's type
  ([khe-sites `DESIGN.md` "Typography"](https://github.com/khelias/khe-sites/blob/main/DESIGN.md#typography)),
  from `@khelias/ui/font.css`; its OFL is `public/fonts/OFL.txt`. No request goes to Google.
  `vite build` writes the bundled dependencies' licenses to `dist/third-party-licenses.md`.
- The stack moves on its own schedule. Code shared with the other app repos
  comes only as a versioned presentation package. The KHE site header is
  `<SiteHeader>` from `@khelias/ui` (khe-ui), pinned exactly and never
  automerged by Renovate
  ([estate ADR-014](https://github.com/khelias/khe-architecture/blob/main/decisions/014-shared-ui-packages.md)).
  `src/components/AppSiteHeader.tsx` renders it and `App.tsx` shows it on
  the start screen only, since a game fills the whole screen; the header's look is the
  package's. The
  footer is `<SiteFooter>` from the same package
  ([estate ADR-014](https://github.com/khelias/khe-architecture/blob/main/decisions/014-shared-ui-packages.md) point 7):
  `App.tsx` passes the game's own code, the Games room, LinkedIn, Privacy and the hosting line, and
  `src/index.css` sets its `--khe-footer-*` values.
- The look follows the KHE family layer
  ([estate ADR-035](https://github.com/khelias/khe-architecture/blob/main/decisions/035-family-shell-and-design-check-with-its-exceptions.md)):
  AI Seiklus has the family header: the red block mark to the khe.ee front
  page, the menu with AI Seiklus current, the game's icon and its name, which is
  no link. Opened directly or installed it
  shows the product view, the game's icon, name and language only, with a KHE.ee link in
  the footer (ADR-035 point 11),
  and everything below the header is the game's own look (estate ADR-035 point 13). It is a lit
  table: pictures drawn with Blender (`art/README.md`), and in `src/index.css` flat colours, no
  gradient, blur or capitals. `npm run lint` ends with `khe-design-lint` (estate ADR-035 point 8;
  usage in khe-ui `AGENTS.md`) and its baseline is empty.
  The game is dark by design, so its header takes the family's dark values whatever the system
  prefers, `<html>` carries `data-theme="dark"`, and there is no theme toggle (estate ADR-035
  point 2, ADR-014 point 7).
- **How a screen is laid out.** Every part of the picture is measured from the screen's height
  (`src/table/Table.tsx`, positions in `src/table/layers.json`, written by `art/pack.py`), so
  the pawns always meet the place. Taller than wide: words on top, the place below. Wider than
  tall, as every TV is: the place on the left, words on the right; `.app--tv` only makes the
  words large. A phone, a TV and a shared phone use the same phase components in
  `src/screens/Play.tsx`.
- The analytics consent banner is khe-sites', loaded unstamped from the
  games.khe.ee root (`/assets/analytics-consent.js` in `index.html`, kept
  out of the bundle by `vite-ignore`), proxied to games.khe.ee by the dev
  server and stubbed in the browser tests; `src/index.css` shows it on the
  start screen only
  ([estate ADR-019](https://github.com/khelias/khe-architecture/blob/main/decisions/019-consent-banner-from-the-origin-root.md)).

## Commands

- `npm run rooms` and `npm run dev`, side by side - the room server on 3107 (`ROOMS_PORT`) with
  the written judge, or the AI with `ANTHROPIC_API_KEY` in the environment, and the page, which
  passes `/adventure/api/` to it. `VITE_API_TARGET` points the page at another server, such as
  the live one
- `npm run eval:check` - whether the accepted answers of the AI (`proxy/eval/accepted.json`) were
  given to the prompts, model and cases in the code, and keep the bounds in `proxy/eval/check.ts`.
  Free, and part of `test:unit`: **a changed prompt, model or effort fails it until a new run is
  accepted**
- `ADVENTURE_KEY=<file with ANTHROPIC_API_KEY> npm run eval -- claude-sonnet-5-6 medium` - asks the AI
  every case five times through promptfoo, for about 2 dollars, in the background; the log in
  `proxy/eval/runs/` ends with the results. `--only screen` (or `twist`, `verdict`) and `--quick`
  try a part. It shares the live game's request limit
- `npm run eval:accept <run.json>` - makes a run the accepted one if it keeps the bounds; with
  `proxy/eval/accepted.json` it grades the same answers again after a change to the graders, for free
- `ADVENTURE_KEY=<file> npm run eval:pairs -- <run.json> <out.json> accepted` - a bigger model
  compares the language and humour of two sets of verdicts, for about 50 cents
- `npm run build` - `tsc -b && vite build`
- `npm run lint` - the server's types, ESLint with type-aware rules and the design check;
  installs `proxy/node_modules` first when it is missing or old, as `test:unit` does
- `npm run test:unit` - node:test via tsx: the rules, the server over real HTTP, the strings
- `npm run ui:smoke` - Playwright plays the game: three phones and a TV, one phone round the
  table to the end, two players on one phone. It starts its own servers (3117 and 5183), but
  Vite refuses a second dev server in one checkout, so stop `npm run dev` first.
  `PLAYWRIGHT_BASE_URL` reuses a running page, `PLAYWRIGHT_BROWSER_CHANNEL` picks a local
  browser. Then `playwright.offline.config.ts`: `tests/offline/` builds production and covers
  the offline start, a worker update and the kill-switch

Predicament, judge and verdict come by chance, so `ui:smoke` compares no pictures: it measures
that everything is inside the screen. Look at a changed screen yourself, at 390x844, 375x667,
1024x768 and 1280x720.

CI runs lint, build, test:unit and ui:smoke. CI's `Images` job also builds both images and scans
them with Grype (`.grype.yaml`: HIGH or CRITICAL with a fix fails; an ignore rule's reason
starts with `until YYYY-MM-DD:` and fails CI once past). The job passes a per-run `APK_REFRESH`
build arg (see the Dockerfiles).
Local image check: `docker build -f web/Dockerfile .` and `docker build ./proxy`.

## Layout

```
art/           Blender scenes the table's pictures come from; by hand, not in CI
build/         sw.ts: compiles the service worker into the build
proxy/
  game/        types.ts, engine.ts (the rules), rooms.ts (devices, clock, judge calls),
               routes.ts, server.ts (entry), judge.ts, claude.ts (the AI judge),
               prompts.ts (what it is told), spending.ts (its price limit a day),
               addresses.ts (what one address may do), predicaments.ts
  eval/        cases/ and the accepted answers to them, run.ts, grade.ts, check.ts, pairs.ts
               (docs/model-strategy.md)
  limits.js    who a request comes from
src/
  room/        the connection to the server and this device's place in a room
  table/       the lit table and where things stand on it
  screens/     Home, Lobby, Play (every phase of a round), parts
  strings.ts   every string, Estonian and English
  i18n/        which language the page is in
  sw.ts        the service worker
web/           Dockerfile and nginx.conf of the web image, sw-kill-switch.js
docs/          predicaments, model-strategy, building-with-ai, decisions/ (ARCHITECTURE.md is at the root)
scripts/       pin-homelab.sh (CI's homelab pin PR)
tests/         ui-smoke.spec.ts, offline/ (the installed app, on a production build), unit/
```

`:hover` rules in `src/index.css` live inside
`@media (hover: hover) and (pointer: fine)`, so a tap on a phone leaves no
sticky hover; a tappable's touch feedback is its `:active` rule.

## Architecture invariants

1. **The browser never calls an AI provider and never sends a prompt**: names, short texts and
   taps only ([ADR 0007](docs/decisions/0007-the-server-holds-the-room.md)).
2. **A secret is left out on the server** (`viewFor` in `proxy/game/engine.ts`), not hidden by
   the page. A new field in `RoomView` says in the engine's test who may see it when.
3. **The rules know no network and no AI.** `engine.ts` takes time and chance as `Dice`.
4. **What a player wrote is in no log line and no error message**, and a name goes to the AI only
   to be screened. khe-homelab's alert matches `proxy: error` and its dashboard `room opened:` and
   `judge ok: what=verdict`.
5. **A phase never waits for somebody who has gone**, except for the plan and way out of a
   rescuer who did not choose to leave, and those no longer than its clock. With a phone each
   every phase has a clock, and a judge that does not answer is replaced by the written one
   (`rooms.ts`).
6. **A request may come twice.** A tap names its round and phase, a seat is asked for with the
   browser's own `ask`.
7. **Origin check:** `Origin` or `Referer` must match `games.khe.ee` or a localhost dev origin,
   otherwise 403.
8. **Per-visitor rate limit** keys on `$http_cf_connecting_ip` in the nginx config in
   `khe-homelab`. Without it every visitor shares one counter behind cloudflared.
9. **The server serves only this game**
   ([estate ADR-003](https://github.com/khelias/khe-architecture/blob/main/decisions/003-adventure-proxy-stays-adventure-only.md)).

## Product invariants

- Rescuing earns 2 points, the picked twist 1, a right bet 1. Three players go round twice.
- Nobody sits out: whoever is not rescuing writes a twist and bets.
- Children may play by default; the switch in the lobby turns the sharper judges on after an
  adult confirms.
- Predicaments are written ahead by people, by the rules in
  [docs/predicaments.md](docs/predicaments.md). A new one names a place drawn in `art/`.
- A room speaks the language it was started in, on every screen. Each string is written in both
  languages, not translated.

## Deployment

CI's `publish` job, on push to main after `App quality` and `Images`, pushes
`ghcr.io/khelias/khe-ai-adventure-proxy` and `-web` as `sha-<commit>` with
SBOM, provenance and an attestation, then moves both `main` tags in one step
([estate ADR-008](https://github.com/khelias/khe-architecture/blob/main/decisions/008-container-images.md)). Nothing in this repo touches the VM.

The web image's build is also copied hourly to the Cloudflare edge fallback
([estate ADR-016](https://github.com/khelias/khe-architecture/blob/main/decisions/016-static-fallback-at-the-edge.md)),
which serves `/adventure/` when the homelab is down; starting a game there
says that there is no connection.

A deploy restarts the server and ends the games in progress; the phones say so.

khe-homelab pins both images as `:main@sha256:<digest>` in
`services/apps/games/docker-compose.yml`. After `publish`, the `Pin homelab`
job runs `scripts/pin-homelab.sh` with a token of the `khe-adventure-pins`
GitHub App, whose key is in the `homelab-pin` environment (main only). It
force-pushes the new pair to `deploy/khe-ai-adventure` there, opens the PR if
none is open and turns on auto-merge. homelab's `validate.yml` lets the App
change only those two digests and checks every pin's attestation, and the
merge is the deploy: a push here is live in minutes. The job skips with a
notice when the secrets are missing, when GHCR's `main` is already a newer
commit, or when a pin is a `sha-` rollback.

Rollback is a khe-homelab change: pin both images to the same
`sha-<full commit>@sha256:<digest>` of a known good commit, never one image
alone, since the page and the server share their types. The pin job then leaves the pins alone until they are
back on `:main@`. The procedure is in khe-homelab's `AGENTS.md`.

## Kill-switch

`sw.js` stays at its URL for good ([estate
ADR-041](https://github.com/khelias/khe-architecture/blob/main/decisions/041-installed-apps-stay-on-their-paths-with-a-worker-each.md)
point 4): a deleted file falls through to `index.html` and leaves the old
worker running. If a deployed worker misbehaves, add this line to the final
stage of `web/Dockerfile`, after the `COPY` of `dist`, and merge it:

```dockerfile
COPY web/sw-kill-switch.js /usr/share/nginx/html/adventure/sw.js
```

Every visitor's worker updates to it on the next visit, removes the
`adventure-shell-` caches and unregisters itself. Open windows are not
reloaded, so a running game continues from the network. Then fix the cause,
remove the line and ship a normal build.

## Automated writers

Automated writers
([estate ADR-007](https://github.com/khelias/khe-architecture/blob/main/decisions/007-automated-writers.md)): Renovate
automerges npm patch and minor updates of stable packages, 0.x patches of
devDependencies, GitHub Actions minor and patch updates, digests and pins
(`renovate.json`, the image scanner and `@khelias/ui` excepted), and
every merge to `main` publishes images that the pin App deploys. An npm or
Actions update is raised only once its release is three days old (seven days
for Grype). Lock file
maintenance is off (`renovate.json` says why). The way
back from a bad one is to revert its commit on `main` and push, which
publishes and pins the previous code; when that is too slow, the `sha-`
rollback above.
