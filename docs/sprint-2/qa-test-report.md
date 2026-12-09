# SDA-015 — Sprint 2 QA report

Verdict: **READY**
Date: 2026-12-09 · Owner: Auto-QC · Story: SDA-015 (#27)
Scope: `docs/sprint-2/BRIEF.md`, `product.md`, `ui.md`, `missions.reference.js`.
Defects filed: **none** (no mission-blocking defect found).

## 1. Summary

| Area | Result |
|---|---|
| Engine tests | 33 / 33 pass |
| Syntax gate | 3 / 3 JS files pass `node --check` |
| Ten mission playthroughs | 10 / 10 passed at 100/100, 3 stars |
| Fix-the-miss | 4 / 4 cases pass, both apply paths rerun to 100 |
| Prediction | 3 / 3 runs correct, insight gated correctly |
| Hints and assisted cap | 5 / 5 cases pass, 2 persisted then 3 on a clean retry |
| Progress | legacy load, m6 unlock, reset all pass |
| Responsive | 1280 / 768 / 360, no horizontal overflow |
| Targets | HINT 57×44, predict 328×44, Clear 54×44, tiers 44, run 52, fix apply 52, steppers 44×44 |
| Console / network | 0 errors, 0 rejections, 0 console errors, 0 failed requests, localhost only |
| Reduced motion | debrief reached immediately, no simulation strip |

## 2. Commands and results

```bash
cd /Users/vinhpham/Projects/system-design-arena
node --test tests/
# tests 33 · pass 33 · fail 0 · cancelled 0 · skipped 0

for f in js/*.js; do node --check "$f"; done
# app.js ok · data.js ok · engine.js ok

curl -s -o /dev/null -w "%{http_code}\n" http://localhost:4173/
# 200
```

Engine harness (`require('./js/data.js')` + `require('./js/engine.js')`):

| Mission | Reference result | Cost / par | Naive build result |
|---|---|---|---|
| m1 | 100, 3★, all checks pass | $1,400 / $1,400 | — |
| m2 | 100, 3★ | $1,700 / $1,700 | — |
| m3 | 100, 3★ | $3,450 / $3,450 | — |
| m4 | 100, 3★ | $2,800 / $2,800 | — |
| m5 | 100, 3★ | $4,050 / $4,050 | — |
| m6 | 100, 3★ | $1,700 / $1,700 | 68, fails media + origin |
| m7 | 100, 3★ | $2,400 / $2,400 | 68, fails pipeline + write |
| m8 | 100, 3★ | $2,400 / $2,400 | 60, fails cache + read + p99 |
| m9 | 100, 3★ | $1,950 / $1,950 | 87, fails reliability |
| m10 | 100, 3★ | $2,200 / $2,200 | 89, fails transcode |

## 3. Ten-mission browser matrix

Each row was played through the UI with a cleared profile: build via the library, confirm checks
pass, run, skip, read the debrief, return to mission select.

| ID | Mission | Pre-run checks | Debrief | Stars | Breakdown | Unlock after |
|---|---|---|---|---|---|---|
| M1 | URL Shortener | 4/4 | MISSION PASSED · 100 | 3 of 3 | 80/80 checks · 20/20 spend | m2 enabled |
| M2 | Photo Drop | 5/5 | MISSION PASSED · 100 | 3 of 3 | 80/80 · 20/20 | m3 enabled |
| M3 | Flash Sale | 6/6 | MISSION PASSED · 100 | 3 of 3 | 80/80 · 20/20 | m4 enabled |
| M4 | Realtime Chat | 6/6 | MISSION PASSED · 100 | 3 of 3 | 80/80 · 20/20 | m5 enabled |
| M5 | Global Search | 7/7 | MISSION PASSED · 100 | 3 of 3 | 80/80 · 20/20 | m6 enabled |
| M6 | Code Drop | 5/5 | MISSION PASSED · 100 | 3 of 3 | 80/80 · 20/20 | m7 enabled |
| M7 | Notification Fanout | 5/5 | MISSION PASSED · 100 | 3 of 3 | 80/80 · 20/20 | m8 enabled |
| M8 | Ride Match | 6/6 | MISSION PASSED · 100 | 3 of 3 | 80/80 · 20/20 | m9 enabled |
| M9 | Payment Ledger | 6/6 | MISSION PASSED · 100 | 3 of 3 | 80/80 · 20/20 | m10 enabled |
| M10 | Global Video | 7/7 | MISSION PASSED · 100 | 3 of 3 | 80/80 · 20/20 | no next card |

Every card footer after return: `BEST 100 / 100 ★★★`. Header progressed to 10 / 10 missions.
Cost-vs-par lines reported `AT PAR` on every reference build.

## 4. Fix-the-miss evidence

**F1 — m1 without cache (complete, single).** Build lb, app×2, sql failed at 80.
Card: `THE CHEAPEST FIX`; `+ Read Cache ×1  $250/mo`;
`DB read 2,850 → 712.5 QPS`; `+$250 → $1,400/mo · PAR $1,400`;
`Apply fix & rerun`. After apply: MISSION PASSED 100, 3 stars, build retained lb, app×2, sql and
gained cache, no assisted label.

**F2 — m3 without queue and worker (complete, two components).** Build gateway, lb, app×6, nosql
failed at 73. Card listed `+ Worker Pool ×1  $200/mo` and `+ Message Queue ×1  $300/mo`;
delta `Worker capacity 0 → 2,000 jobs/s`; `+$500 → $3,450/mo · PAR $3,450`.
After apply: MISSION PASSED 100, 3 stars.

**F3 — m3 partial.** Build lb, app×1, cache, sql: 2/6 passing, score 47.
Card: `BEST NEXT MOVE`; `+ API Gateway ×1`; `DB read 1,200 → 1,020 QPS`;
`Still missing: Write smoothing · Peak capacity · Database write load`;
`This closes 3 of 6 checks. Rerun to see the next bottleneck.`; primary button enabled.

**F4 — m1 no affordable move (copy re-checked after refresh).** Build lb, app×2, sql, replica,
$1,450 / $1,600: 3/4 passing. No fix card. Footer line:
`Nothing affordable within budget. Free up budget or remove a component to try again.`

## 5. Prediction evidence

Build m1 `{lb:1}` produced three failing rows: Peak capacity, Database read load, p99 latency.
First failure is Peak capacity.

| Run | Selection | Debrief | Insight after |
|---|---|---|---|
| none | no row selected | MISSION FAILED · 40, no prediction line | 0 / 0 (unchanged) |
| wrong | Database read load (second row) | `PREDICTION · Database read load — WRONG, FIRST MISS Peak capacity` | 0 / 1 |
| correct | Peak capacity (first row) | `PREDICTION · Peak capacity — CORRECT` | 1 / 2 |

Clean build (4/4 passing): PREDICT block hidden, HINT disabled, insight unchanged at 1 / 2.
The mission-select insight line rendered `INSIGHT 2/3` with aria
`Prediction accuracy: 2 of 3 correct` when a legacy `insight` fixture was loaded.

## 6. Hints and assisted cap, m6 (Code Drop)

m6 was unlocked from a seeded m1–m5 profile with no m6 best score, so the cap was visible.

Setup: lb, app×2, sql → 2/5 passing. HINT enabled.

- Panel: title `HINT`; sub `Using a hint marks this run ASSISTED and locks stars at 2.`;
  tiers `01 FOCUS`, `02 CAPABILITY`, `03 EXACT FIX`.
- Tier 1: `Edge delivery is the first check to fail: Immutable snippets should leave the origin
  immediately.`
- Tier 2: `Look at the EDGE lane — Edge delivery is the bottleneck.`
- Tier 3: `Add Edge CDN ×1 + Object Storage ×1 for $300/mo.` ·
  `DB read 2,744 → 1,097.6 QPS` · `Still missing: Database read load.` · `Apply fix & rerun`.
- Opening tier 1 set the topbar `ASSISTED` chip; it remained after `Got it`.

The build was then completed to the reference (cdn, object, cache added) and run:
MISSION PASSED, score 100, aria `2 of 3 stars, capped by hint use`, label
`ASSISTED RUN · 3-STAR RATING LOCKED`; stored `m6.stars = 2`.

Fresh `Run it again` cleared the chip. The same build rerun with no hint: MISSION PASSED, 100,
`3 of 3 stars`, no assisted label; stored `m6.stars = 3`.

## 7. Progress

**Legacy load.** Wrote a v1 document with m1–m5 passed (m3 at 2 stars) and insight `2/3`, then
reloaded: header `5 / 10 MISSIONS` plus `INSIGHT 2/3`; m6 unlocked (`READY ☆☆☆`), m7 locked
(`Clear Code Drop to unlock`); four cards locked.

**Reset.** `Reset progress` → dialog `Reset all progress?` → `Reset`: localStorage key removed,
header `0 / 10 MISSIONS`, nine cards locked, insight absent.

**Unlock seed.** Re-seeded m1–m5, reloaded: `5 / 10 MISSIONS`, m6 unlocked with 0 stars.

## 8. Responsive, targets, motion

| Viewport | Screen | scrollWidth / clientWidth |
|---|---|---|
| 1280 | select | 1280 / 1280 |
| 1280 | mission | 1280 / 1280 |
| 768 | mission | 768 / 768 |
| 360 | select | 360 / 360 |
| 360 | mission | 360 / 360 |
| 360 | hint modal | 360 / 360 |
| 360 | debrief | 360 / 360 |

Measured at 360px: HINT 57×44; predict row 328×44; Clear 54×44 (visible only after selection);
hint tiers 44, 44, 44; run button 328×52; fix apply 258×52; library steppers (edge, visible)
44×44 each.

Reduced motion (`prefers-reduced-motion: reduce`): running a clean m1 reference build opened the
debrief synchronously — MISSION PASSED, 100 — with the simulation strip hidden and no skip needed.

## 9. Console and network

Three instrumented page loads covered playthrough, fix/prediction/hint, responsive and reduced
motion sessions. Hooks installed before the app scripts recorded:

- `window.onerror`: 0
- `unhandledrejection`: 0
- `console.error`: 0
- failed fetch/XHR: 0 (the app makes none)
- resource origins: `http://localhost:4173` only; no CDN, no external call

## 10. Defects

No mission-blocking defects. No GitHub issues filed. Type/label conventions for any future defect:
`type:bug`, `priority:high`, `risk:medium`, `status:ready`, milestone `Sprint 2: Make failure teach`.

## 11. Non-blocking observations

1. Fix delta renders one decimal (`712.5 QPS`) while the brief's prose example says `712`; the
   requirement is "one projected metric" and the value is the engine's exact result, so this is
   presentation-only and does not block.
2. The debrief assisted label is `ASSISTED RUN · 3-STAR RATING LOCKED` only when the raw result
   exceeded the cap. An assisted run that already scored below 90 would show `ASSISTED RUN` alone.
   The tested case (assisted raw 100) shows the specified label; copy consistency for sub-90
   assisted runs should be confirmed by Design in Sprint 3.
3. Product copy changed since the earlier pass (the no-fix line now reads `Free up budget or remove
   a component to try again.`) and was re-verified after a refresh.

## 12. Verdict

**READY.** All Sprint 2 acceptance criteria exercised by SDA-015 pass: ten missions at 100 / 3
stars with the unlock chain, four fix-the-miss shapes with working apply-and-rerun, prediction and
insight gating, three hint tiers with the assisted 2-star cap and a clean 3-star retry, legacy
progress plus reset, no overflow at 1280 / 768 / 360, 44px targets, reduced motion, and a clean
console/network. No mission-blocking defect was found.
