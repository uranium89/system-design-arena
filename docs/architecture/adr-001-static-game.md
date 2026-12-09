# ADR-001: Static, no-framework browser game

Status: accepted · Date: Sprint 1 · Deciders: Solution Architect, Product Owner (human)

## Context

System Design Arena is a single-player, offline-capable game: five missions, deterministic
simulation, explainable debrief, local progress. The whole product is a handful of screens with
heavy client-side interaction and no shared data, auth, or server logic. The team is small and
Sprint 1 must ship a playable v1 on Vercel with no operational surface.

The real alternatives were (a) plain HTML/CSS/ES2020 modules as static files, (b) Next.js
static export with React, (c) Vite + React SPA.

## Decision

Ship plain static files: `index.html`, `styles.css`, `js/data.js`, `js/engine.js`,
`js/app.js`. No framework, no bundler, no build step. The engine is a pure UMD-style module
usable by both the browser and `node --test`. Deploy by serving the directory from Vercel.

## Why

- **The hard part is the simulation, not the UI.** The scoring engine is pure functions; a
  framework buys nothing there and adds a boundary between tests and production code.
- **Determinism and testability.** `node --test` runs the real shipped `engine.js` with zero
  transformation. No transpile step means no "works in test, differs in build" class of bug.
- **No dependency risk or supply chain.** Local assets only, no CDN, no lockfile churn, no
  framework upgrade cycle for a five-mission game.
- **Instant load and trivial hosting.** One HTML entry, cacheable static assets, no hydration,
  no server runtime, no cold start. Vercel serves bytes.
- **The team can read all of it.** A new contributor can open three files and understand the
  whole game; framework conventions would hide the product logic.

## Tradeoffs vs Next.js / React

| Concern | Static vanilla | Next.js / React |
|---|---|---|
| Build/deploy | none; copy files | build step, framework runtime, config |
| State/render | manual DOM + explicit state machine | declarative components, easier list/diff |
| Code volume | more DOM plumbing in `app.js` | less per-screen boilerplate |
| Test story | engine tested directly in Node | needs transform or separate package |
| Perf | minimal JS, no hydration | larger baseline bundle |
| Ecosystem | none (by design) | routing, data, components |
| Upgrade risk | none | framework + React majors |
| Hiring familiarity | lower | higher |

The tradeoffs we accept: `app.js` will contain more imperative rendering code, and we forgo
React DevTools and component reuse. We mitigate with a single immutable state object, small
render functions per region, and event delegation. If the product later needs accounts,
multiplayer, or a large content pipeline, this decision should be revisited — the engine's
purity means it can be lifted into any framework unchanged.

## Consequences

- All UI behaviour, including the state machine and persistence, is explicit in `app.js`;
  there is no framework to hide ordering bugs, so transitions must be centralised.
- No new dependency may be added without a superseding ADR approved by the architect and a
  human (per AGENTS.md).
- `index.html` is the only entry point; deep links are in-page state, not routes, so Vercel
  needs no rewrite rules.
- Bundle size is whatever we write; performance work is authoring discipline, not tooling.
- The engine contract in `architecture.md` §3 is the integration seam and must stay frozen.
