# khe-ai-adventure

Workspace-wide rules (push, review, docs, estate ADRs) are in [khe-workspace
`AGENTS.md`](https://github.com/khelias/khe-workspace/blob/main/AGENTS.md).

Pass-the-phone party adventure for 3-6 adult players (18+): one shared
device, the AI narrates, the group debates, the engine applies state. Live at
games.khe.ee/adventure. This repo owns the app, proxy, prompts, contracts and
product docs; infrastructure is in `khe-homelab`.

## Stack

- Frontend (`src/`): React 19, Vite 8, Tailwind v4 (`@tailwindcss/vite`),
  Zustand 5, Playwright smoke tests, `tsx` for unit tests. Node 26 (`.nvmrc`).
- TypeScript is two packages on purpose: `@typescript/native` (TS 7)
  supplies `tsc`, and `typescript` is aliased to `@typescript/typescript6`
  because typescript-eslint does not support TS 7 yet. A plain Renovate bump
  of `typescript` to 7 breaks lint.
- Proxy (`proxy/`, own `package.json`): Express 5, Anthropic SDK and a Gemini
  fetch adapter, shipped as a multi-stage `node:26-alpine` image whose runtime
  stage has no npm. Default and allowed models are at the top of
  `proxy/server.js`; the reasoning is in `docs/model-strategy.md`.
- Web image (`web/`, build context the repo root): the Vite build served by
  `nginx-unprivileged` on 8080 under `/adventure/`. At start,
  `web/40-adventure-config.sh` writes `API_SECRET` into `config.js`, which
  `src/api/adventure.ts` loads when the first request needs a signature;
  `public/config.js` is the empty placeholder for dev and `ui:smoke`.
- Installed app
  ([estate ADR-041](https://github.com/khelias/khe-architecture/blob/main/decisions/041-installed-apps-stay-on-their-paths-with-a-worker-each.md)):
  `public/manifest.webmanifest`, the icons rendered from `public/icon.svg`
  with `rsvg-convert` (the maskable one at 80% scale on the same violet), and
  the worker `src/sw.ts`, which `build/sw.ts` compiles into `sw.js` with the
  shell's file list. Its cache prefix is `adventure-shell-`; `config.js` and
  `/adventure/api/` stay outside it, and a new worker waits for every window
  to close, so a running game is never reloaded. Offline the app opens with a
  notice (`offlineNotice`); only the Mock provider plays without a network.
  It opens in Estonian, in a tab and installed, until a language is chosen
  ([khe-sites ADR-001](https://github.com/khelias/khe-sites/blob/main/docs/decisions/001-khe-ee-pages-are-one-static-page-per-language.md) point 8).
- Fonts: Familjen Grotesk for the shell, the family's type
  ([khe-sites `DESIGN.md` "Typography"](https://github.com/khelias/khe-sites/blob/main/DESIGN.md#typography),
  `--sans` in `src/index.css`) from `@khelias/ui/font.css`, and Fraunces on the
  stage only (the game screens: the story text and the narrator), latin and
  latin-ext subsets, self-hosted from `src/assets/fonts/` (`@font-face` at the
  top of `src/index.css`); the OFL of both is `public/fonts/OFL.txt`. No request goes to Google. `vite build` writes the
  bundled dependencies' licenses to `dist/third-party-licenses.md`.
- The stack moves on its own schedule. Code shared with the other app repos
  comes only as a versioned presentation package. The KHE site header is
  `<SiteHeader>` from `@khelias/ui` (khe-ui), pinned exactly and never
  automerged by Renovate
  ([estate ADR-014](https://github.com/khelias/khe-architecture/blob/main/decisions/014-shared-ui-packages.md)).
  `src/components/AppSiteHeader.tsx` renders it and `App.tsx` wires it to
  the store's `language`; the header's look is the
  package's, and `src/index.css` sets only its width and amber. The
  footer is `<SiteFooter>` from the same package
  ([estate ADR-014](https://github.com/khelias/khe-architecture/blob/main/decisions/014-shared-ui-packages.md) point 7):
  `App.tsx` passes the Games room (its name from `@khelias/ui/rooms`), GitHub,
  LinkedIn and Privacy, then the AI disclosure and
  the hosting line from `src/i18n/translations.ts`; `src/index.css` places
  it and sets its `--khe-footer-*` values from the app's tokens. A header or
  footer release changes every `ui:smoke` baseline that shows it.
- The look follows the KHE family layer
  ([estate ADR-035](https://github.com/khelias/khe-architecture/blob/main/decisions/035-family-shell-and-design-check-with-its-exceptions.md)):
  AI Seiklus has the family header: the red block mark to the khe.ee front
  page, the menu with AI Seiklus current, the game's icon and its name, which is
  no link, since a tap would reload a running game. Opened directly or installed it
  shows the product view, the game's icon, name and language only, with a KHE.ee link in
  the footer (ADR-035 point 11),
  and its accent is the family's `adventure`
  (`--accent` the dark value, `--accent-deep` the light one). Everything
  below the header is the game's content and off the family rule (estate
  ADR-035 point 13): its look is decided here, and the stage and its
  controls still carry gradients, an amber glow, capitals and wide tracking.
  `npm run lint` ends with `khe-design-lint` (estate ADR-035 point
  8; usage in khe-ui `AGENTS.md`), against `khe-design-lint-baseline.json`.
  The content being off the family rule does not take it out of the check:
  the check reads all of `src/`, the baseline only shrinks, and a departure
  this repo decides on takes an opt-out line with its reason.
  `khe-design-lint.json` names the narrator's prompts and `lang-packs.ts`,
  text sent to the model, as content, exempt from the emoji, palette and
  dash rules.
  The game is dark by design, a content theme committed to one setting, so
  its header takes the family's dark values (khe-sites `DESIGN.md`) whatever
  the system prefers, with the `.ee` in the app's amber (the block stays Home
  red, the buttons are filled chips without outline), and `<html>`
  carries `data-theme="dark"` so the package's dark values follow. As a room
  committed to one theme it shows no theme toggle (estate ADR-035 point 2, ADR-014 point 7).
- The analytics consent banner is khe-sites', loaded unstamped from the
  games.khe.ee root (`/assets/analytics-consent.js` in `index.html`, kept
  out of the bundle by `vite-ignore`), proxied to games.khe.ee by the dev
  server and stubbed in `tests/ui-smoke.spec.ts`
  ([estate ADR-019](https://github.com/khelias/khe-architecture/blob/main/decisions/019-consent-banner-from-the-origin-root.md)).

## Commands

- `npm run dev` - frontend dev server; proxies `/adventure/api/` and the
  consent banner to live
- `npm run build` - `tsc -b && vite build`
- `npm run lint` - ESLint with type-aware rules
- `npm run test:unit` - node:test via tsx, which takes JSX settings from
  `tsconfig.app.json` so a test can render a component; it first runs
  `npm ci` in `proxy/` when its `node_modules` is missing or older than
  `package.json` or the lock file, because `proxy-server.test.ts` drives the real
  Express app (`createApp` in `proxy/server.js`, which listens only as the
  entry point) with the provider calls stubbed
- `npm run ui:smoke` - headless Playwright against the Mock provider;
  `PLAYWRIGHT_BASE_URL` reuses a running server instead of starting one,
  `PLAYWRIGHT_BROWSER_CHANNEL` picks a local browser over bundled Chromium.
  It then runs `playwright.offline.config.ts`: `tests/offline/` builds
  production and covers the offline start, signing after it, a worker update
  and the kill-switch, always on bundled Chromium
- `npm run playtest -- --genre=Thriller --duration=Short --language=et` -
  prompt-quality run, transcripts into `playtest-transcripts/`, rubric in
  `docs/prompt-audit.md`
- `npm run eval` - deterministic checks over those transcripts, report only;
  `-- --dir=<path>` reads another directory, `-- --threshold=<ratio>` and
  `-- --threshold=<check>=<ratio>` (repeatable, overrides the default) gate
  it. Exit 0 pass or report-only, 1 a check below its bound, a named check
  without samples or no checkable turns, 2 usage or input error. API-error
  turns are excluded from every check
- `npm run eval:gate` - `eval` with the committed bounds
- `npm run proxy:smoke` - signed smoke against the live proxy
- `npm run schema:hashes` - print each schema's hash and fail if
  `ALLOWED_SCHEMA_HASHES` in `proxy/server.js` does not match; the allowlist
  itself is edited by hand

`proxy:smoke` needs `API_SECRET`, and `npm run dev` against the live proxy
needs the same value as `VITE_API_SECRET`. It lives in
`services/apps/games/.env` on the VM; the operator fetches it, never the
agent (estate ADR-023 keeps secrets with a person), with
`ssh khe@docker-vm 'cd /home/khe/homelab/services/apps/games && set -a && . ./.env && printf %s "$API_SECRET"'`
into the variable, never into a file or the conversation.

CI runs lint, build, test:unit, ui:smoke, schema:hashes and `node --check`
on `proxy/server.js`, `proxy/limits.js` and `proxy/gemini-response.js`. CI's
`Images` job also builds both images and scans them with Grype
(`.grype.yaml`: HIGH or CRITICAL with a fix fails; an ignore rule's reason
starts with `until YYYY-MM-DD:` and fails CI once past). The job passes a
per-run `APK_REFRESH` build arg (see the Dockerfiles).
Local image check: `docker build -f web/Dockerfile .` and `docker build ./proxy`.

Prompt or model changes also get a playtest; judge them by transcripts and
proxy telemetry, not one attractive run.

`ui:smoke` baselines live in `tests/__screenshots__/{darwin,linux}`. CI
compares the linux set, so regenerate it inside
`mcr.microsoft.com/playwright:v<version>-noble` matching the installed
`@playwright/test`, with `npx playwright test tests/ui-smoke.spec.ts
--update-snapshots=all` (plain `--update-snapshots` rewrites only those past
the tolerance), on a copy without `node_modules` so the container's `npm ci`
leaves the host's alone. `mobile-game-over.png` renders slightly differently
from run to run, so regenerating it only adds noise; leave it unless the
screen changed.

## Layout

```
build/         sw.ts: compiles the service worker into the build
src/
  sw.ts        the service worker
  api/         live + mock providers, runtime config
  components/  the screens (Setup, Role, Secret, Game, GameOver, ...)
  game/        engine, actions, secrets, transcript, types, abilityText
    prompts/   prompt builders (story-gen, turn, contract, craft, ...)
  i18n/        et + en language packs
  store/       Zustand gameStore
proxy/
  server.js        schema guard, origin check, provider calls, editor pass
  generation.js    one request: deadline, contract retries, editor routing
  limits.js        per-client and global usage budgets, IPv6 /64 client key
  gemini-response.js  Gemini response parsing: safety blocks, truncation
  et-style-guide.js  system prompt for the Estonian editor pass
  *.d.ts           types for the unit tests; not shipped in the image
web/           Dockerfile, nginx.conf, config.js entrypoint of the web image,
               sw-kill-switch.js
docs/          api-contract, model-strategy, prompt-audit, ui-ux,
               game-systems-audit; ADRs in decisions/ (ARCHITECTURE.md is
               at the root)
scripts/       playtest.ts, eval/{check,lib}.ts, proxy-smoke.ts, schema-hashes.ts,
               pin-homelab.sh (CI's homelab pin PR), README.md
tests/         ui-smoke.spec.ts, offline/ (the installed app, on a production
               build), unit/{game,eval,runtime-config,proxy-limits,
               proxy-generation,proxy-server,gemini-response,sheet-motion,
               site-header}.test.ts
```

`:hover` rules in `src/index.css` live inside
`@media (hover: hover) and (pointer: fine)`, so a tap on a phone leaves no
sticky hover; a tappable's touch feedback is its `:active` rule.

## Architecture invariants

1. **The browser never calls an AI provider.** All generation goes through
   `proxy/`.
2. **Exact schema hash allowlist** (`ALLOWED_SCHEMA_HASHES` in
   `proxy/server.js`). A changed request shape updates both sides in the same
   commit: `npm run schema:hashes` prints the new hashes, the allowlist is
   updated by hand, and the same command then passes.
3. **Origin check:** `Origin` or `Referer` must match `games.khe.ee` or a
   localhost dev origin, otherwise 403.
4. **Per-visitor rate limit** keys on `$http_cf_connecting_ip` in the nginx
   config in `khe-homelab`. Without it every visitor shares one counter
   behind cloudflared.
5. **HMAC secret:** the frontend's key must equal `API_SECRET` (proxy). It
   comes from `window.__ADVENTURE_CONFIG__.apiSecret` (the web image's
   runtime `config.js`), falling back to the build-time `VITE_API_SECRET`
   (`src/api/runtimeConfig.ts`), which only `npm run dev` uses. The key is
   fetched when the first request is signed, because an offline start has no
   `config.js` and the worker never stores it. The web
   container gets `API_SECRET` from `services/apps/games/.env` on the VM, the
   same value the proxy reads.
6. **Rate and token budgets are security controls.** `PROXY_MAX_*` bounds
   the abuse ceiling of the client-supplied system prompt
   ([ADR 0006](docs/decisions/0006-client-supplied-system-prompt.md));
   raising them widens it. Per client (IPv6 keyed on its /64):
   `PROXY_MAX_REQUESTS_PER_HOUR` 80, `PROXY_MAX_TOKENS_PER_HOUR` 300000,
   `PROXY_MAX_TOKENS_PER_DAY` 1200000. Across all visitors:
   `PROXY_MAX_TOKENS_GLOBAL_PER_DAY` 5000000, an unverified starting value;
   the provider-side quota is the real ceiling. Those are the defaults in
   `proxy/server.js`; production sets all four in khe-homelab's
   `services/apps/games/docker-compose.yml`, which is where to read or change
   them. CodeQL is not required here, and its one
   `js/system-prompt-injection` alert on `proxy/server.js` is knowingly open
   per ADR 0006. A second alert is the signal worth acting on.
7. **The proxy serves only this game.** Another app that adds AI output
   copies the guard pattern into its own backend; the proxy does not become
   a shared AI service
   ([estate ADR-003](https://github.com/khelias/khe-architecture/blob/main/decisions/003-adventure-proxy-stays-adventure-only.md)).

## Product invariants

From `ROADMAP.md`:

- One shared device, no live multiplayer; setup in about a minute.
- Nobody sits out: no mechanic removes a player from the table.
- Choices cost something. `expectedChanges[].change = -1` moves a parameter
  toward its worst state and is the cost direction, `+1` improves it
  (`applyParameterChanges` in `src/game/engine.ts`).
- Parameters are group state, not personal meters.
- Secrets stay private until the reveal.
- Cheaper model first; an expensive one is opt-in, and only when measured.

## Audience and content

- **18+.** The Gemini API terms require adult users. The last setup step
  asks for a self-declared confirmation that every player is 18 or older
  (`Settings.adultsConfirmed`, kept in localStorage as
  `adventureAdultsConfirmed`); the start button and `generateStories` refuse
  without it. The footer carries the AI disclosure, the group, place and
  detail fields say their text goes to the AI provider, and a copied story
  ends with an AI-generated credit line. A self-declaration is not age
  verification, and the launcher sits next to a kids' game, so the terms'
  "likely to be accessed by" minors wording stays a residual risk.
- **Content rules** are `CONTENT_RULES` in `src/game/prompts/craft.ts`, part of
  the turn system prompt and all three story prompts. Gemini calls also send
  `safetySettings` at `BLOCK_ONLY_HIGH`, and a blocked or truncated response
  returns 502 instead of partial text (`proxy/gemini-response.js`).
- Upstream provider error messages go only to the log; the client gets
  `{ error: 'Upstream error' }`. The proxy's own 400, 413 and 429 errors keep
  their detailed body.

## Estonian editor pass

Estonian (`language='et'`) player-facing text (scene, choices, story and
sequel texts) goes through a second call to `GEMINI_MODEL` with the editorial
prompt in `proxy/et-style-guide.js`; in `proxy/server.js` `turnEditorTasks`
and `structuredEditorTasks` build the tasks and `runEditorTasks` runs them,
inside a 25 s budget
(`EDITOR_TOTAL_BUDGET_MS`). A failure falls back to the unedited
text. It runs with thinking off (or at the model's lowest level), is capped at 40
tasks, is skipped when the global day budget has no room, and its actual
tokens count against the global budget only. The `proxy ok` log line reports
them as `editor_tokens=<n>`.

One 115 s deadline per `/generate` request (`REQUEST_BUDGET_MS`) covers the
provider call, the contract retries and the editor pass, so the response
stays under nginx's 120 s `proxy_read_timeout`. A retry starts only with at
least 20 s left (`MIN_RETRY_BUDGET_MS`, unverified), the editor gets the
lesser of its 25 s and what is left, and a request that hits the deadline
answers 504. An empty-choices turn whose retries the deadline cut short also
answers 504 rather than being coerced into a game over.

## Deployment

CI's `publish` job, on push to main after `App quality` and `Images`, pushes
`ghcr.io/khelias/khe-ai-adventure-proxy` and `-web` as `sha-<commit>` with
SBOM, provenance and an attestation, then moves both `main` tags in one step
([estate ADR-008](https://github.com/khelias/khe-architecture/blob/main/decisions/008-container-images.md)). Nothing in this repo touches the VM.

The web image's build is also copied hourly to the Cloudflare edge fallback
([estate ADR-016](https://github.com/khelias/khe-architecture/blob/main/decisions/016-static-fallback-at-the-edge.md)),
which serves `/adventure/` when the homelab is down, so nothing secret goes
into the static build: the secret reaches the browser only through the
`config.js` the container writes at start, and the copy carries a stub
without it. With the proxy down, a turn shows `aiUnavailable`
(`src/api/proxyErrors.ts`).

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
alone (invariant 2). The pin job then leaves the pins alone until they are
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
for Grype). Lock file maintenance is not held by that, so its weekly PR
waits for a merge by hand. The way
back from a bad one is to revert its commit on `main` and push, which
publishes and pins the previous code; when that is too slow, the `sha-`
rollback above.
