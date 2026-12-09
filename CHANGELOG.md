# Changelog

All notable changes to System Design Arena are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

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
