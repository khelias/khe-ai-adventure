# Architecture Decision Records

These ADRs capture decisions that define the shape of AI Adventure.
They are intentionally short: enough context to understand the tradeoff, enough
consequences to know what future changes must respect.

## Index

| ADR | Status | Decision |
|---|---|---|
| [0001](./0001-ai-provider-strategy.md) | Superseded by 0008 | Use Gemini 2.5 Flash as the default live model and keep Claude as opt-in quality mode. |
| [0002](./0002-proxy-and-schema-guard.md) | Superseded by 0007 | Route all provider calls through the proxy and enforce exact schema hash allowlists. |
| [0003](./0003-client-owned-game-state.md) | Superseded by 0007 | Keep game mechanics deterministic and app-owned; use AI for narration and proposals. |
| [0004](./0004-special-abilities-as-separate-action.md) | Superseded by 0007 | Spend special abilities through a separate player action, not normal choices. |
| [0005](./0005-pass-the-phone-secrets.md) | Superseded by 0007 | Keep private secret goals client-side and reveal them through pass-the-phone UX. |
| [0006](./0006-client-supplied-system-prompt.md) | Superseded by 0007 | Accept the client-supplied system prompt as a bounded risk; keep the CodeQL alert visible. |
| [0007](./0007-the-server-holds-the-room.md) | Accepted | The server holds the room, asks the AI and shows each device only what it may know. |
| [0008](./0008-the-judge-is-claude-sonnet.md) | Accepted | Claude Sonnet picks the twist and gives the verdict, Haiku screens the texts, chosen by a blind comparison. |

## ADR Template

```md
# ADR-NNNN: Title

- **Status:** Proposed | Accepted | Superseded | Deprecated (YYYY-MM-DD)

## Context

## Decision

## Consequences
```
