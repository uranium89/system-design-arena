# SDA-006 — QA Test Plan

Story: SDA-006 (#8) · Owner: Auto-QC · Build: `66ca88c` (SDA-005 game UI)
Status: executed · Verdict delivered in `docs/qa/test-report.md`

## 1. Objective

Independent, evidence-backed quality verdict on the playable Sprint 1 build. Confirm the five
missions are playable end-to-end with the brief's reference builds, that failure is explained,
and that onboarding, persistence, responsive layout, focus, reduced motion, console, and network
meet the contract in `AGENTS.md` and `docs/BRIEF.md`. Defects are reported and routed, never
fixed in QA-owned code paths.

## 2. Scope

In scope:
- Pure engine and syntax gates (`node --test`, `node --check`).
- All five missions via the real UI, using the brief §6 reference builds.
- One deliberately failing build (M1 without cache).
- Fresh-profile onboarding, reload persistence, reset progress.
- Layout at 1280px and 360px; horizontal overflow.
- Keyboard focus visibility; interactive target size.
- `prefers-reduced-motion: reduce` behaviour.
- Browser console errors, unhandled rejections, failed requests, external calls.

Out of scope:
- Deployment/smoke test (DevOps, `docs/ops/**`).
- Visual pixel review against `docs/design/ui-spec.md` beyond layout/overflow.
- Performance profiling, cross-browser matrix, screen-reader sweeps.
- Editing `index.html`, `styles.css`, `js/**`.

## 3. Environment

| Item | Value |
|---|---|
| OS | macOS 26.7.3 |
| Node | v26.14.0 |
| Browser | Chromium via browser harness (CDP), fresh profile |
| App | `http://localhost:4173` (`python3 -m http.server 4173`, already running) |
| Viewports | 1280×800 (desktop), 360×740 (mobile) |
| Storage | `localStorage` cleared before the run; key `sda.progress.v1` |
| Motion | Default motion for the main pass; `reduce` emulated for the reduced-motion pass |

## 4. Commands

```bash
cd /Users/vinhpham/Projects/system-design-arena
node --test tests/
node --check js/data.js
node --check js/engine.js
node --check js/app.js
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:4173/
```

Expected: 27 engine tests pass; every `node --check` exits 0; HTTP 200.

## 5. Mission matrix (reference builds, from BRIEF §6)

| # | Mission | Reference build | Par cost | Checks |
|---|---|---|---|---|
| 1 | URL Shortener | `lb, app×2, cache, sql` | $1,400 | 4 |
| 2 | Photo Drop | `cdn, object, lb, app×2, cache, sql` | $1,700 | 5 |
| 3 | Flash Sale | `gateway, lb, app×6, nosql, queue, worker` | $3,450 | 6 |
| 4 | Realtime Chat | `ws×3, lb, app×2, cache, nosql` | $2,800 | 6 |
| 5 | Global Search | `lb, app×8, cache, sql, replica, search, queue, worker` | $4,050 | 7 |

Builds are entered only through the UI: mission card, then the library `+` control whose
`aria-label` starts `Add one <name>` (app and ws clicked N times).

## 6. Pass/fail criteria

A mission row passes when all are true:
1. Debrief verdict is `MISSION PASSED`.
2. Score is `100 / 100` and breakdown is `80/80 CHECKS · 20/20 SPEND`.
3. Stars render `3 of 3 stars` and persist as `{score:100, stars:3, passed:true}`.
4. Every requirement row is `PASS` with the brief's exact value and target.
5. `Next mission` is enabled (except M5, whose next control is `FINAL` and disabled by design).

Negative case passes when:
- Verdict is `MISSION FAILED`, stars `0 of 3`.
- The failing requirement is named with actual vs target ("Database read load, 2,850 / 2,500 QPS").
- `Next mission` is disabled and carries the `LOCKED` tag and locked aria-label.
- The assertive live region announces the score and first miss.

UX/persistence passes when first visit opens How to play and unlocks only M1; a reload restores
best score/stars/unlocks; reset clears storage and relocks M2–M5.

Responsive passes when `documentElement.scrollWidth <= clientWidth` and
`body.scrollWidth <= body.clientWidth` at 1280 and 360, with no element extending past the viewport.

Accessibility passes when keyboard focus paints a visible amber ring (2px, offset 2px) and every
interactive target measures at least 44×44 CSS px. Reduced motion passes when Run reaches the
debrief immediately (simulation strip never shown) with the final score rendered.

Runtime passes with zero console errors, zero unhandled rejections, zero failed requests, and zero
external network requests.

## 7. Procedure

1. Run the §4 commands and record counts.
2. Clear `localStorage`, reload, verify onboarding and M1-only unlock, dismiss How to play.
3. For each mission in order: open/advance, add the reference build via `Add one …`, run, wait for
   the debrief, record verdict/score/stars/check values/Next state. Advance via `Next mission`.
4. From M5, return to missions, open M1, remove the Read Cache, run, record the failure evidence.
5. Reload; verify persistence. Open Reset progress, confirm, verify cleared state.
6. Measure overflow and target sizes at 1280 and 360; capture screenshots.
7. Emulate reduced motion, reload, replay all five missions, verify instant debriefs.
8. Export console/error/request counters from the page.

## 8. Defect routing

Only a mission-blocking defect is filed, with repro steps, expected/actual, severity, evidence,
labels `type:bug`, `priority:high`, `risk:medium`, `status:ready`, and milestone
`Sprint 1: Playable v1`. Non-blocking observations are recorded in the report; they do not gate
the verdict. Fixes belong to the owning role, not QA.

## 9. Evidence to capture

- Command output (test totals, syntax results).
- Mission matrix with per-check values.
- Failure-case debrief text and live-region announcement.
- Overflow measurements and screenshots at 1280 and 360.
- Focus ring computed style and target dimensions.
- Reduced-motion timing and simulation-strip state.
- Console/network counters.
