# AGENTS.md — the contract for every agent in this repo

Read `docs/BRIEF.md` before touching anything. It is the source of truth for product, numbers,
and the engine contract. If a story and the brief disagree, stop and ask the Scrum Master.

## Product

**System Design Arena** — a static browser game. The player builds an architecture under traffic,
budget, and SLA pressure, then runs a deterministic simulation and gets an explainable debrief.
No login, no backend, no custom server.

## Stack

- Plain HTML, CSS, and ES2020 JavaScript. No framework, no build step.
- Local fonts and assets only. No CDN scripts in production.
- `node --test` for the pure engine. No test framework dependency.
- Vercel static hosting. `index.html` is the entry point.

## Commands

```bash
python3 -m http.server 4173      # local playtest at http://localhost:4173
node --test tests/               # engine tests
node --check js/engine.js        # syntax gate
```

## File ownership

| Path | Owner | Rule |
|---|---|---|
| `docs/product/**` | Product Owner | brief-derived PRD, stories, acceptance criteria |
| `docs/architecture/**` | Solution Architect | architecture, engine contract, ADR, risks |
| `docs/design/**` | Designer | tokens, layout, interaction, responsive spec |
| `js/data.js`, `js/engine.js`, `tests/**` | Backend | pure game model + tests |
| `index.html`, `styles.css`, `js/app.js`, `assets/**` | Frontend | UI, interaction, animation, persistence |
| `docs/qa/**` | Auto-QC | test plan, evidence, defects |
| `docs/ops/**` | DevOps | deploy record, smoke test |
| `docs/release/**` | Release | release notes, version record |

An agent writes only inside its owned paths for the current story. Do not edit another role's
files to "fix" them; report the defect instead.

## Engine boundary

- `js/engine.js` is pure: no DOM, no `localStorage`, no network, no randomness, no clock.
- `js/data.js` is data only: components, missions, requirement definitions, copy.
- `js/app.js` owns all DOM, state, rendering, sound, storage, and animation.
- The engine must work in both the browser (`window.SDA_ENGINE`) and Node (`module.exports`).
- The same `build` + mission must always produce the same score and metrics.

## Definition of done (every story)

1. Acceptance criteria in the issue are met and evidenced.
2. `node --test tests/` passes (backend and any story that touches the engine).
3. `node --check` passes for every touched JS file.
4. No console errors on a full mission playthrough.
5. Responsive check at 360px, 768px, and 1280px; no horizontal scroll.
6. Focus states visible; interactive targets ≥ 44px; reduced motion respected.
7. Branch pushed, PR opened with `Closes #<issue>`, labels and milestone set.
8. Reviewer verdict recorded before merge. Never merge red, never push to `main`.

## Release checklist

Every release PR must review `README.md` before merge.

- Update the live URL and latest version.
- Update the feature list when gameplay or the user-facing surface changes.
- Add links for new sprint briefs and the release record.
- Update commands, project layout, or screenshots when they no longer match the repo.
- If the README needs no change, say so in the release PR body.

A release is not done until the README describes the version that is live.

## Delivery rules

- Story ID → issue → branch `story/<id>-<slug>` → PR → squash merge.
- One story, one concern. If a fix needs another role's file, open a defect issue.
- No new dependency without an ADR approved by the Solution Architect and a human.
- Copy is part of the product: no filler, no fake metrics, no placeholders in the shipped game.

## Quality bar

The game must feel like a game: a clear objective, meaningful choices, fast feedback, a reason to
retry. A beautiful screen that does not explain why a build failed is a bug.
