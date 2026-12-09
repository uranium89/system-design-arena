# Changelog

All notable changes to System Design Arena are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.2.0] - 2026-12-09

Sprint 3: **Replay pressure**. Live at <https://system-design-arena-six.vercel.app>.

### Added

- Stress test in every passing debrief: 2x traffic, 5x traffic, and a 50% burst against the
  same build, with the first failing check and its numbers.
- Hard mode for every cleared mission: 20% more traffic and a 10% larger budget, with a
  persistent HARD badge after a pass.
- Clean-run tracking: pass with no hints, no applied fix, and at or below par.
- Mastery strip for caching, edge, async, reliability, and search, driven by clean runs.
- Local progress schema now stores `clean` and `hard` flags without a version bump.
- MIT license.
- Contributing guide, security policy, and code of conduct.
- README refreshed for the ten-mission game, live URL, project layout, and license.

[1.2.0]: https://github.com/uranium89/system-design-arena/releases/tag/v1.2.0

## [1.1.0] - 2026-12-09

Sprint 2: **Make failure teach**. Live at <https://system-design-arena-six.vercel.app>.

### Added

- Five new missions: Code Drop, Notification Fanout, Ride Match, Payment Ledger, Global Video —
  ten missions and 30 stars total, with pattern tags on every mission.
- `suggestFix` in the pure engine: cheapest complete one- or two-component fix, or the best partial
  move when nothing completes.
- Debrief **THE CHEAPEST FIX / BEST NEXT MOVE** card with projected metric, cost delta, cost vs
  par, and **Apply fix & rerun**.
- Predict-the-first-failure control with a correct/wrong debrief verdict and persistent
  `INSIGHT {correct}/{total}` accuracy.
- Three-tier hint panel (Focus, Capability, Exact Fix); any hint marks the attempt assisted and
  caps stars at 2.
- Assisted-run chip, capped-star persistence, and a fresh retry path back to 3 stars.
- Pattern tags, ten-mission select, mission-count header, and a 30-star topbar total.
- Docs: Sprint 2 product, architecture, UI spec, QA plan/report, deploy update, release record.

### Fixed

- Hidden tabs now render the final score immediately instead of starting at 0.
- Fix delta picks the metric with the largest relative movement; clearer fix cost and
  `Rerun without fix` action.
- Prediction markers read as radio buttons; canvas and library removal buttons have distinct
  accessible labels.
- No-affordable-fix copy reads “Free up budget…”.

[1.1.0]: https://github.com/uranium89/system-design-arena/releases/tag/v1.1.0

## [1.0.0] - 2026-12-09

First public release. Live at <https://system-design-arena-six.vercel.app>.

### Added

- Five playable missions: URL Shortener, Photo Drop, Flash Sale, Realtime Chat, Global Search.
- Deterministic scoring engine returning score, stars, per-requirement checks, and a metrics
  snapshot; pure, with no DOM, storage, network, randomness, or clock.
- Component catalogue of 13 edge, compute, and data components with cost, capacity, and latency
  effects.
- Mission-control UI: mission select with stars and unlock chain, three-column desktop control
  room, single-column mobile layout, live telemetry strip, and an explainable debrief overlay.
- Local progress persistence via `localStorage` with a reset control and first-run "how to play"
  onboarding.
- Accessibility and responsive behaviour: visible focus states, skip link, `prefers-reduced-motion`
  support, no horizontal scroll at 360px, and interactive targets at least 44×44.
- Delivery documentation: brief, PRD, stories, architecture and ADR, UI spec, QA test plan and
  report, deploy record, and release record.
- Vercel static production deployment with a recorded smoke test and rollback procedure.

### Fixed

- Raised sub-44px touch targets (`#checklist-toggle`, library group headers, `#brand-home`) to
  44×44 and corrected mission-card `aria-label` separator spacing, both found in QA.

[1.0.0]: https://github.com/uranium89/system-design-arena/releases/tag/v1.0.0
