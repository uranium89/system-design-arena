# SDA-015 — Sprint 2 QA test plan

Status: executed · Owner: Auto-QC · Story: SDA-015 (#27) · Milestone: Sprint 2: Make failure teach
Source of truth: `docs/sprint-2/BRIEF.md`, `docs/sprint-2/product.md`, `docs/sprint-2/ui.md`,
`docs/sprint-2/missions.reference.js`.

## 1. Objective

Independently decide READY / NOT READY for Sprint 2: ten playable missions, fix-the-miss,
predict-the-bottleneck, hints and the assisted cap, legacy progress, responsive layout, and a clean
console. Report mission-blocking defects only.

## 2. Environment

| Item | Value |
|---|---|
| Repo | `/Users/vinhpham/Projects/system-design-arena` |
| Branch / HEAD | `main` @ `6394934` (QA does not commit or push) |
| Server | `python3 -m http.server 4173`, already running, `http://localhost:4173` → HTTP 200 |
| Browser | Chromium via browser harness, real page, background tab |
| Storage | `localStorage` cleared before the first run; legacy fixture written only for the load test |
| Viewports | 1280×900, 768×900, 360×800 |
| Motion | default, then `prefers-reduced-motion: reduce` |

Background-tab constraint: rAF and timers can throttle. Removals are driven through the library
minus control (`.lib-row[data-id=<id>] .step-btn`, first match), and a running simulation is
completed with `#sim-skip`. No canvas `×` control is used.

## 3. Commands

```bash
cd /Users/vinhpham/Projects/system-design-arena
node --test tests/
for f in js/*.js; do node --check "$f"; done
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:4173/
```

Engine arithmetic is cross-checked with a Node harness that requires `js/data.js` and
`js/engine.js` and evaluates each mission's `referenceBuild` and a naive build. Browser checks are
driven through the same public DOM the player uses.

## 4. Test cases

### 4.1 Static and engine

| ID | Check | Pass condition |
|---|---|---|
| S1 | `node --test tests/` | 0 failures, 0 skipped |
| S2 | `node --check` on every `js/*.js` | exit 0 for each file |
| S3 | Ten reference builds | 100/100, 3 stars, cost = par |
| S4 | One naive build per new mission | at least one failed requirement |
| S5 | `suggestFix` fixtures | single, pair, partial, none-affordable, already-passing, deterministic |

### 4.2 Ten-mission playthrough

| ID | Mission | Reference build |
|---|---|---|
| M1 | m1 URL Shortener | lb, app×2, cache, sql |
| M2 | m2 Photo Drop | cdn, object, lb, app×2, cache, sql |
| M3 | m3 Flash Sale | gateway, lb, app×6, nosql, queue, worker |
| M4 | m4 Realtime Chat | ws×3, lb, app×2, cache, nosql |
| M5 | m5 Global Search | lb, app×8, cache, sql, replica, search, queue, worker |
| M6 | m6 Code Drop | cdn, object, lb, app×2, cache, sql |
| M7 | m7 Notification Fanout | lb, app×3, nosql, queue, worker |
| M8 | m8 Ride Match | lb, app×4, cache, nosql |
| M9 | m9 Payment Ledger | lb, app×2, sql, replica, queue, worker |
| M10 | m10 Global Video | cdn, object, lb, app×2, cache, sql, queue, worker |

Per mission: open the card, build via library `+`, confirm all checks pass before running, run,
skip, read the debrief (score, stars, breakdown, cost vs par), return to select and confirm the
next card is unlocked and the card shows `BEST 100 / 100` with three stars.

### 4.3 Fix-the-miss

| ID | Build | Expected |
|---|---|---|
| F1 | m1: lb, app×2, sql (no cache) | `THE CHEAPEST FIX`; `+ Read Cache ×1`; `DB read 2,850 → 712.5 QPS`; apply passes 100 |
| F2 | m3: gateway, lb, app×6, nosql (no queue/worker) | two additions (Worker Pool, Message Queue); apply passes 100 |
| F3 | m3: lb, app×1, cache, sql | `BEST NEXT MOVE`, `Still missing:` list, apply enabled |
| F4 | m1: lb, app×2, sql, replica | no card; `Nothing affordable within budget. Free up budget or remove a component to try again.` |

Apply must preserve the rest of the build, add only the suggested components, rerun to a normal
(unassisted) run, and not change stars by itself.

### 4.4 Prediction

| ID | Case | Expected |
|---|---|---|
| P1 | build with three failing checks, no row selected | run records nothing; `insight` unchanged |
| P2 | select a failing check that is not first | `PREDICTION · … — WRONG, FIRST MISS …`; `total +1`, `correct` unchanged |
| P3 | select the first failing check | `PREDICTION · … — CORRECT`; `total +1`, `correct +1` |
| P4 | clean build | no PREDICT block, no insight update, HINT disabled |
| P5 | change build after selecting | selection cleared |

### 4.5 Hints and assisted cap (m6, not cleared in that state)

| ID | Case | Expected |
|---|---|---|
| H1 | open HINT on a failing build | panel title HINT, sub line, tiers FOCUS / CAPABILITY / EXACT FIX |
| H2 | open each tier | tier 1 names first failure + why; tier 2 names lane; tier 3 names additions + projected metric |
| H3 | any tier opened | `ASSISTED` chip appears and persists after closing the panel |
| H4 | assisted 100 run | debrief shows 100, `2 of 3 stars, capped by hint use`, `ASSISTED RUN · 3-STAR RATING LOCKED`; stored m6 stars = 2 |
| H5 | fresh retry, no hint | chip gone; 100 with 3 stars; stored m6 stars = 3 |

### 4.6 Progress

| ID | Case | Expected |
|---|---|---|
| R1 | legacy `sda.progress.v1` with m1–m5, insight 2/3 | loads; header shows 5/10 missions and `INSIGHT 2/3`; m6 unlocked, m7 locked |
| R2 | Reset progress → Reset | storage removed; 0/10 missions; 9 cards locked; insight hidden |
| R3 | seed m1–m5, reload | m6 READY with 0 stars |

### 4.7 Responsive, targets, motion, console

| ID | Case | Expected |
|---|---|---|
| U1 | 1280 select and mission | `scrollWidth == clientWidth` |
| U2 | 768 mission | `scrollWidth == clientWidth` |
| U3 | 360 select, mission, hint modal, debrief | no horizontal overflow |
| U4 | 360 controls | HINT, predict rows, Clear, run, fix apply, hint tiers, library steppers ≥ 44px |
| U5 | reduced motion, clean reference build | run commits immediately; debrief present; no sim strip needed |
| U6 | whole session | 0 errors, 0 unhandled rejections, 0 console errors, 0 failed requests, no external origins |

## 5. Entry / exit criteria

Entry: all code merged on `main`, server serving 200, tests runnable.

Exit: every case above executed with recorded evidence. READY requires all mission, fix,
prediction, hint, progress, responsive and console cases to pass. A mission-blocking defect, any
red engine test, or any console error on a full playthrough forces NOT READY.

## 6. Out of scope

Code changes (Auto-QC writes only `docs/sprint-2/qa-*.md` and defect issues), performance
benchmarks, cross-browser matrix beyond the harness Chromium, and Sprint 3 non-goals.
