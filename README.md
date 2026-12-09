# System Design Arena

Traffic is the enemy. Budget is the constraint. Design the system that survives.

A browser game for software engineers and architects: read the mission, buy components, build an
architecture across edge / compute / data lanes, then run a deterministic traffic simulation. Every
requirement is checked and explained. Five missions, three stars each, no account.

## Play locally

```bash
python3 -m http.server 4173
# open http://localhost:4173
```

## Test the engine

```bash
node --test tests/
```

## Docs

- [Sprint 1 brief](docs/BRIEF.md) — product, component economics, simulation math, missions
- [Agent contract](AGENTS.md) — ownership, quality gates, delivery rules
- `docs/product/` — PRD and stories
- `docs/architecture/` — architecture and engine contract
- `docs/design/` — visual and interaction spec

Built by the Hermes scrum team: Product Owner, Solution Architect, Designer, Backend, Frontend,
Auto-QC, DevOps, Release.
