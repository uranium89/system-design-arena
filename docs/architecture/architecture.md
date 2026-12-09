# System Design Arena — Architecture (SDA-002)

Status: build-ready · Owner: Solution Architect · Source of truth: `docs/BRIEF.md`

## 1. Runtime topology

```
browser (no account, no network calls)
  index.html
    ├─ styles.css
    ├─ js/data.js    → window.SDA_DATA    (static catalogue + missions)
    ├─ js/engine.js  → window.SDA_ENGINE  (pure evaluate)
    └─ js/app.js     → DOM, state, render, sound, localStorage
Vercel static hosting: files served as-is, index.html entry, no rewrites, no server
```

There is no backend, no build step, and no third-party script. All persistence is
`localStorage`. The engine runs unmodified in Node for tests (`module.exports`) and in the
browser (`window.SDA_ENGINE`). This is the only deployment topology in Sprint 1.

## 2. Module boundaries

| Module | Owns | Must never |
|---|---|---|
| `js/data.js` | components (cost, max, lane, effects), missions, requirement definitions, copy | compute results, read DOM/clock/random |
| `js/engine.js` | `evaluate(level, build, components)`: metrics, checks, score, stars, failures | touch DOM, storage, network, `Date`, `Math.random` |
| `js/app.js` | screen state, rendering, input, animation, sound, `localStorage`, routing | re-implement simulation math or scoring |

Dependency direction is one-way: `app → engine → data`-shaped inputs. `engine` receives
`components` as an argument; it does not import `data.js` at call time, so the same engine is
testable with hand-built catalogues. `data.js` never imports either module.

`build` is a plain object `{ componentId: count }`. Unknown ids are ignored by cost and effects;
counts are clamped to the component's `max` at validation, and violations surface as a
`build.invalid` failure, never a thrown exception.

## 3. Engine contract (frozen)

```js
evaluate(level, build, components) -> {
  passed, score, stars, requirementScore, efficiencyScore,
  checks: [{ id, label, pass, value, target, unit, detail }],
  metrics: { peakRps, originRps, appCapacity, dbReadQps, dbWriteQps, dbReadCap,
             dbWriteCap, dbUtil, p99, cost, budget, remaining, searchQps,
             socketCapacity, workerCapacity, dbLabel },
  failures: [checkId, ...]
}
```

Rules the implementation must honour:

- Pure and total: any `build` (including `{}` or over-max) returns a result, never throws.
- Deterministic: no clock, randomness, locale, or iteration-order dependence. Checks are
  emitted in `data.js` declaration order.
- `checks[i]` is the only source of pass/fail text; the debrief renders `label`, `value`,
  `target`, `unit`, `detail` verbatim. No UI-side recomputation.
- `score = round(80 × passed/total + round(20 × clamp((budget−cost)/(budget−parCost), 0, 1)))`, `passed` is
  the AND of every check, `stars = passed ? (score ≥ 90 ? 3 : 2) : 0`; an empty build scores 0.
- `remaining = budget − cost` may be negative; failure is reported, not blocked.
- `dbLabel` names the winning store (`Postgres`, `Postgres + Replica`, `NoSQL`, `none`) so the
  debrief explains which capacity won when both exist.

Adding a requirement means adding a check definition in `data.js` and a branch in the engine's
check builder — never a change to the shape above. Shape changes require an ADR amendment and
a major-version note in `data.js`.

## 4. Scoring pipeline

```
build ─► validate (clamp counts, drop unknown) ─► derive booleans (has lb/gateway/cache/…)
      ─► compute metrics (BRIEF §5, fixed order) ─► evaluate checks (data.js definitions)
      ─► requirementScore, efficiencyScore, score, stars, failures ─► app renders debrief
```

`app.js` stores only inputs (`build` per mission) and outcomes (best score/stars) — never
derived metrics. Reload re-runs `evaluate`, so a corrected engine automatically produces
correct debriefs for saved builds.

## 5. UI state machine

```
BOOT ─► MISSION_SELECT ─► BRIEF ─► BUILD ⇄ LIBRARY_FILTER
                                  │        └─ live preview: evaluate(current build) (debounced 0ms,
                                  │           synchronous; no simulation animation)
                                  ├─► SIMULATING ─► DEBRIEF ─► (retry) BUILD
                                  │                         ├─ (passed) MISSION_SELECT (next unlocked)
                                  │                         └─ (passed) BRIEF(next)
                                  └─► HOW_TO_PLAY (modal, returns to prior state)
MISSION_SELECT ─► HOW_TO_PLAY ─► MISSION_SELECT
any state ─► ERROR_BOUNDARY (render failure) ─► MISSION_SELECT
```

- One immutable `state` object; transitions are explicit functions; invalid transitions are
  ignored and logged once (no throw).
- `SIMULATING` is presentation-only: it animates the already-computed result. The engine has
  finished before the animation starts, so reduced-motion or skip jumps straight to `DEBRIEF`.
- `DEBRIEF` is modal over the frozen game screen; back/Escape returns to `BUILD`, never mutates
  the saved best until the player dismisses.
- Persistence is written on `DEBRIEF` entry (`bestScore`, `bestStars`, `unlocked`), atomically
  under one key. Corrupt/incompatible storage is discarded and rebuilt from defaults.

## 6. Formula walkthrough and evidence

Order (as implemented, matching BRIEF §5): peak → origin → appCapacity → cache hit → read/write
load → capacities → util → p99 → derived search/socket/worker → cost → checks. Note two
non-obvious consequences: `originRps` already includes the CDN factor, so DB load falls with
CDN even though only media missions can buy it; and a queue changes writes from
`origin × (1−read)` to `base × (1−read) × 2`, so it can *raise* write load on some missions —
the M3 check is "write load ≤ capacity", not "queue present = safe".

Arithmetic below was produced by transcribing BRIEF §5 into a script
(`/Users/vinhpham/.hermes/profiles/solution-architect/cache/scratch/sda_check.py`) and running
`python3 sda_check.py`. Every reference build satisfies every check; every listed naive build
fails at least one.

| M | build | cost | appCap / peak | origin | readQ / cap | writeQ / cap | util | p99 / target | other checks | verdict |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 ref | lb, app2, cache, sql | 1400 | 4000 / 3000 | 3000 | 712.5 / 3000 | 150 / 1200 | 0.24 | 110 / 250 | at par | PASS (100, 3★) |
| 1 naive | app1, sql | 650 | 2000 / 3000 ✗ | 3000 | 2850 / 3000 | 150 / 1200 | 0.95 | 390 / 250 ✗ | peak ✗, read ✗ | FAIL |
| 2 ref | cdn, object, lb, app2, cache, sql | 1700 | 4000 / 3600 | 1440 | 306 / 3000 | 216 / 1200 | 0.18 | 90 / 350 | cdn+object ✓, origin≤2000 ✓ | PASS (100, 3★) |
| 2 naive | lb, app2, cache, sql | 1400 | 4000 / 3600 | 3600 | 765 / 3000 | 540 / 1200 | 0.45 | 110 / 350 | cdn+object ✗, origin ✗ | FAIL |
| 3 ref | gateway, lb, app6, nosql, queue, worker | 3450 | 12000 / 12000 | 10200 | 4080 / 6000 | 1800 / 3000 | 0.68 | 155 / 400 | worker 2000 ≥ 1800 ✓, gateway ✓ | PASS (100, 3★) |
| 3 naive | lb, app6, cache, sql | 2400 | 12000 / 12000 | 12000 | 1200 / 3000 | 7200 / 1200 ✗ | 6.00 | 170 / 400 | gateway ✗, queue/worker ✗ | FAIL |
| 4 ref | ws3, lb, app2, cache, nosql | 2800 | 4000 / 3000 | 3000 | 375 / 6000 | 1500 / 3000 | 0.50 | 110 / 150 | sockets 24000 ✓, HA ✓ | PASS (100, 3★) |
| 4 naive | ws2, app2, cache, sql | 1750 | 2000 / 3000 ✗ | 3000 | 375 / 3000 | 1500 / 1200 ✗ | 1.25 | 365 / 150 ✗ | sockets 16000 ✗, HA ✗ | FAIL |
| 5 ref | lb, app8, cache, sql, replica, search, queue, worker | 4050 | 16000 / 16000 | 16000 | 3600 / 6000 | 800 / 1200 | 0.67 | 120 / 500 | search 4800 ≤ 5000 ✓, freshness ✓ | PASS (100, 3★) |
| 5 naive | lb, app8, cache, sql | 2900 | 16000 / 16000 | 16000 | 3600 / 3000 ✗ | 1600 / 1200 ✗ | 1.33 | 170 / 500 | search ✗, freshness ✗ | FAIL |

Checks confirmed for pass column: M4 socket 3×8000=24000 ≥ 20000; M3 smoothed writes
1500×0.6×2=1800 ≤ worker 1×2000; M5 search 16000×0.3=4800; scores use `Math.round`, giving
100, three stars, on every reference build (efficiency 20 points at par). Freshness requires all three of
`search`, `queue`, `worker`, so a build without the queue fails it even if search is present.

## 7. Risks and mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Engine/UI contract drift | wrong debrief, silent scoring bug | engine is pure and owns all math; UI only renders `checks`/`metrics`; shapes covered by snapshot tests |
| Requirement copy vs formula drift | player told the wrong reason | check `label`/`detail` generated from one definition in `data.js`; arithmetic table above is a regression fixture |
| `localStorage` schema change | lost progress, crash on load | versioned key, parse in `try/catch`, validate shape, fall back to defaults; never migrate destructively |
| Animation / reduced motion | motion-sensitive users, skip path bugs | reduce-motion bypasses animation to `DEBRIEF`; simulation is precomputed so skipping cannot change outcome |
| Vercel static routing | deep links 404 | single `index.html`, in-page state; no client-side paths; `vercel.json` only for headers/caching |
| Content correctness (mission numbers) | mission unwinnable or trivial | reference + naive builds per mission in tests; any data change must keep both outcomes |
| Balance fragility | one stat tweak flips missions | table-driven tests compute exact pass/fail; po99/threshold changes require architect review |
| No build step hides type errors | runtime `undefined` in engine | `node --check`, JSDoc shapes on public functions, defensive defaults for every component |

## 8. Test strategy

Pure engine (`node --test tests/`):

1. **Reference solutions** — the five §6 builds return `passed === true`, expected score/stars.
2. **Naive builds** — each listed naive build returns `passed === false` and the expected
   `failures` set (at minimum one failure per mission).
3. **Boundaries** — exactly-at-target values pass (e.g. M3 appCap 12000 vs 12000; M5 search
   4800 vs 5000); one unit under fails; util 0.80 vs 0.81 p99 penalty.
4. **Zero/edge builds** — `{}` returns a result, 0 capacity, no throw; over-max counts clamp;
   unknown ids ignored; `sql`+`nosql` uses stronger capacity per axis while cost counts both.
5. **Determinism** — same inputs evaluated twice deep-equal; key order irrelevant.
6. **Formula fixtures** — one test per metric asserting the §5 expression on a hand-worked build.

Browser acceptance (Auto-QC, evidence in `docs/qa/`): full playthrough of all five missions at
360/768/1280px; no console errors; live preview updates before run; debrief names failing metric,
value and target; reduced-motion playthrough reaches debrief; reload restores best score;
locked mission cannot be entered; keyboard-only run of one mission.
