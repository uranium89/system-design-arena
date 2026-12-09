# System Design Arena

Traffic is the enemy. Budget is the constraint. Design the system that survives.

A static browser game for software engineers and architects. Read the mission, buy components,
build an architecture across edge, compute, and data lanes, then run a deterministic traffic
simulation. Every requirement is checked and explained. Ten missions, three stars each, no account.

**Live:** https://system-design-arena-six.vercel.app · **Latest release:** v1.2.0

## What is in the game

- Ten missions, from a URL shortener to a global video platform.
- A pure scoring engine with explainable checks, score, stars, and a metrics snapshot.
- Fix-the-miss: a failed run shows the cheapest component change and can apply it and rerun.
- Predict-the-bottleneck: guess the first failure before launch and track your accuracy.
- Three hint tiers, with the 3-star ceiling locked when you use one.
- Stress test: after a pass, rerun the same build at 2x traffic, 5x traffic, or a 50% burst.
- Hard mode: replay any cleared mission with 20% more traffic and a 10% larger budget.
- Clean runs and mastery: finish a mission with no hints, no fix, and at or below par to fill the caching, edge, async, reliability, and search tracks.
- Local progress, best scores, clean runs, hard clears, and prediction accuracy in `localStorage`.

## Run locally

```bash
python3 -m http.server 4173
# open http://localhost:4173
```

There is no build step and no install step.

## Test

```bash
node --test tests/
node --check js/data.js
node --check js/engine.js
node --check js/app.js
```

The engine is pure. It has no DOM, storage, network, randomness, or clock.

## Project layout

```text
index.html          entry page
styles.css          control-room styling
js/data.js          components, missions, requirement definitions
js/engine.js        evaluate and suggestFix
js/app.js           UI, simulation, progress, accessibility
tests/              node:test fixtures for the engine
docs/               sprint briefs, product, architecture, design, QA, operations, releases
```

## Docs

- [Sprint 1 brief](docs/BRIEF.md): component economy, formulas, first five missions
- [Sprint 2 brief](docs/sprint-2/BRIEF.md): fix, prediction, hints, missions 6 to 10
- [Sprint 3 brief](docs/sprint-3/BRIEF.md): stress test, hard mode, clean runs, mastery
- [v1.2.0 release](docs/release/v1.2.0.md): latest shipped feature set and verification
- [Product](docs/product/): PRD and stories
- [Architecture](docs/architecture/): module boundaries and engine contract
- [Design](docs/design/): UI and interaction spec
- [Operations](docs/ops/deploy.md): Vercel deploy, smoke test, rollback
- [Releases](docs/release/): release records
- [Agent contract](AGENTS.md): file ownership and delivery gates

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request. Open an issue first, keep
one concern per change, and include the commands and browser evidence you used.

Participation is covered by the [Code of Conduct](CODE_OF_CONDUCT.md).

## Security

Report vulnerabilities privately through the GitHub Security tab. See [SECURITY.md](SECURITY.md).

## License

MIT. See [LICENSE](LICENSE).

Copyright (c) 2026 System Design Arena contributors.
