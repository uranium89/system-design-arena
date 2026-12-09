# System Design Arena — Sprint 1 Brief

Status: locked for Sprint 1 · Owner: Product Owner + Solution Architect
This file is the source of truth. If a story, spec, or line of code disagrees with it, the brief wins.

## 1. What we are building

A browser game that makes system-design practice feel like a mission, not a course.

The player is a software architect on call. Each mission gives a product, a traffic profile, a
monthly infrastructure budget, and a set of non-negotiable requirements. The player buys
components, assembles an architecture across edge / compute / data lanes, watches the live
telemetry move, then runs a traffic simulation. Every requirement is checked by a deterministic
engine and explained in a scored debrief. Pass the mission, unlock the next one.

No account. No backend. No AI grading. Open the page and play.

**One-line pitch:** *Traffic is the enemy. Budget is the constraint. Design the system that survives.*

## 2. The loop (target: 90 seconds on mission 1, 3–5 minutes on mission 5)

1. **Mission select** — five missions, best stars, locked/unlocked state.
2. **Brief** — narrative, traffic profile, budget, live requirement checklist.
3. **Build** — add components from the library; live metrics show the consequences before launch.
4. **Simulate** — a short traffic animation, then the debrief.
5. **Debrief** — score, stars, pass/fail per requirement with the exact number that failed, and a
   one-paragraph lesson. Retry or advance.
6. **Progress** — best score and stars persist in `localStorage`.

The game must be winnable but not trivially so: a naive build fails at least one requirement on
every mission, and there is more than one valid architecture on most missions.

## 3. Screens

- **Mission select** — brand, total stars, five mission cards, "how to play", reset progress.
- **Mission (game)** — three-column control room on desktop:
  - left: brief, traffic facts, live requirement checklist, run button;
  - centre: architecture canvas with EDGE / COMPUTE / DATA lanes and fixed CLIENT node;
  - right: component library grouped by lane, with cost and key stat.
  - telemetry strip under the canvas: peak handled, DB load, p99, spend.
- **Debrief** — modal or full overlay: PASSED/FAILED, score out of 100, stars, requirement rows,
  lesson, retry / next / missions.
- **How to play** — modal, three steps, dismissible.

Mobile: single column, brief → canvas → library; the run button stays reachable. No horizontal
scroll at 360px.

## 4. Component catalogue (canonical numbers)

| id | name | lane | cost/mo | max | effect |
|---|---|---|---|---|---|
| `cdn` | Edge CDN | edge | 150 | 1 | On media missions, origin peak ×0.4; −20ms on media path |
| `lb` | Load Balancer | edge | 250 | 1 | Lets every app server count; required for reliability |
| `gateway` | API Gateway | edge | 300 | 1 | Drops 15% of peak as bot/abuse traffic; +10ms |
| `app` | App Server | compute | 250 | 8 | 2,000 RPS each; only one counts without a load balancer |
| `ws` | WebSocket Server | compute | 300 | 4 | 8,000 concurrent sockets each |
| `worker` | Worker Pool | compute | 200 | 4 | 2,000 async jobs/s each |
| `cache` | Read Cache | data | 250 | 1 | 75% of reads never reach the database; −25ms |
| `sql` | Postgres Primary | data | 400 | 1 | 3,000 read QPS / 1,200 write QPS |
| `replica` | Read Replica | data | 300 | 1 | Requires `sql`; +3,000 read QPS; counts as HA |
| `nosql` | NoSQL Cluster | data | 900 | 1 | 6,000 read QPS / 3,000 write QPS; replicated (HA) |
| `queue` | Message Queue | data | 300 | 1 | Smooths write bursts to 2× base writes; +10ms |
| `object` | Object Storage | data | 150 | 1 | Required store for media missions |
| `search` | Search Index | data | 350 | 1 | 5,000 search queries/s |

The client is fixed and free. Components are bought with a monthly budget; cost is the sum of
selected component costs (multiples count multiple times).

## 5. Simulation model (deterministic, no randomness)

```
peakRps        = baseRps × burst
originRps      = peakRps × (media && cdn ? 0.4 : 1) × (gateway ? 0.85 : 1)
appCapacity    = (lb ? appCount : min(appCount, 1)) × 2000
cacheHit       = cache ? 0.75 : 0
dbReadQps      = originRps × readRatio × (1 − cacheHit)
dbWriteQps     = queue ? baseRps × (1 − readRatio) × 2
                       : originRps × (1 − readRatio)
dbReadCap      = max(sql ? 3000 + (replica ? 3000 : 0) : 0,
                     nosql ? 6000 : 0)
dbWriteCap     = max(sql ? 1200 : 0, nosql ? 3000 : 0)
dbUtil         = max(dbReadQps / dbReadCap, dbWriteQps / dbWriteCap)
p99             = 60
                + (lb ? 5 : 0)
                + (gateway ? 10 : 0)
                + (appCount ? 30 : 120)
                + (hasDatabase ? 40 : 150)
                + (queue ? 10 : 0)
                − (cache ? 25 : 0)
                − (media && cdn ? 20 : 0)
                + (dbUtil > 0.8 ? 60 : 0)
                + (appCapacity < originRps ? 200 : 0)
searchQps      = originRps × 0.3
socketCapacity = wsCount × 8000
workerCapacity = workerCount × 2000
cost           = Σ component cost × count
```

If both `sql` and `nosql` are present, the stronger capacity wins for each axis (the other is
waste); cost still counts both. A missing database gives 0 capacity and fails database checks.

## 6. Missions

Common facts: `media` toggles CDN offload; `concurrent` is only used by mission 4.

| # | id | title | baseRps | read ratio | burst | budget | p99 target | media | concurrent |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `m1` | URL Shortener | 1,500 | 0.95 | 2× | $1,600 | 250ms | no | — |
| 2 | `m2` | Photo Drop | 1,200 | 0.85 | 3× | $2,200 | 350ms | yes | — |
| 3 | `m3` | Flash Sale | 1,500 | 0.40 | 8× | $3,900 | 400ms | no | — |
| 4 | `m4` | Realtime Chat | 1,000 | 0.50 | 3× | $3,400 | 150ms | no | 20,000 |
| 5 | `m5` | Global Search | 4,000 | 0.90 | 4× | $5,000 | 500ms | no | — |

Par spend (full efficiency): M1 $1,400 · M2 $1,700 · M3 $3,450 · M4 $2,800 · M5 $4,050.

### Mission requirements

Every requirement is pass/fail and equally weighted inside the 80-point requirement score.

**M1 — URL Shortener.** "A link shortener just hit the front page of Hacker News. Keep redirects
fast and the database alive." Checks: peak capacity ≥ 3,000 RPS; DB read load ≤ 2,500 QPS; p99 ≤
250ms; cost ≤ $1,600.
Reference solution: `lb, app×2, cache, sql` = $1,400.

**M2 — Photo Drop.** "A photo-sharing app launches. Every image is being served by the app tier.
Get the bytes off the origin and keep the feed responsive." Checks: `cdn` + `object` present;
origin peak ≤ 2,000 RPS; DB read load ≤ 1,000 QPS; p99 ≤ 350ms; cost ≤ $2,200.
Reference solution: `cdn, object, lb, app×2, cache, sql` = $1,700.

**M3 — Flash Sale.** "A checkout system meets an 8× spike. Orders must survive; bots must not."
Checks: `gateway` present; `queue` + `worker` present with worker capacity ≥ smoothed writes;
peak capacity ≥ 12,000 RPS; DB write load ≤ write capacity; p99 ≤ 400ms; cost ≤ $3,900.
Reference solution: `gateway, lb, app×6, nosql, queue, worker` = $3,450.

**M4 — Realtime Chat.** "20,000 people are typing. Presence must be instant, messages must land,
and one dead box cannot take the room down." Checks: socket capacity ≥ 20,000; `cache` present
(presence); peak capacity ≥ 3,000 RPS; reliability (`lb` + ≥2 app servers + replicated store);
p99 ≤ 150ms; cost ≤ $3,400.
Reference solution: `ws×3, lb, app×2, cache, nosql` = $2,800.

**M5 — Global Search.** "200 million documents, 16,000 peak queries, and an index that cannot go
stale." Checks: `search` present with query load ≤ 5,000 QPS; freshness (`search` + `queue` +
`worker`); peak capacity ≥ 16,000 RPS; DB read load ≤ read capacity; DB write load ≤ write
capacity; p99 ≤ 500ms; cost ≤ $5,000.
Reference solution: `lb, app×8, cache, sql, replica, search, queue, worker` = $4,050.

## 7. Scoring

```
requirementPoints = 80 × (passed checks / total checks)
efficiencyPoints  = round(20 × clamp((budget − cost) / (budget − parCost), 0, 1))
score             = round(requirementPoints + efficiencyPoints)   // 0–100
passed            = every check passes
stars             = passed ? (score >= 90 ? 3 : 2) : 0
```

`parCost` is the reference build's monthly cost: the spend target that earns full efficiency.
A build cheaper than par still earns the full 20 points. An empty build scores 0, regardless of
the budget check. All five reference builds therefore score 100 and three stars; any valid build
that spends above par scores below 90 and earns two.

A mission unlocks the next one only when `passed` is true. Best score and stars persist.
Failure is informative, never punitive: the debrief names the metric, the target, and the miss.

## 8. Engine contract (must not drift)

`js/data.js` exposes `window.SDA_DATA = { components, levels }` (also `module.exports` for Node).
`js/engine.js` exposes `window.SDA_ENGINE` (also `module.exports`) with:

```js
evaluate(level, build, components) -> {
  passed, score, stars,
  requirementScore, efficiencyScore,
  checks: [{ id, label, pass, value, target, unit, detail }],
  metrics: { peakRps, originRps, appCapacity, dbReadQps, dbWriteQps, dbReadCap,
             dbWriteCap, dbUtil, p99, cost, budget, remaining, searchQps,
             socketCapacity, workerCapacity, dbLabel },
  failures: [checkId, ...]
}
```

`build` is a plain map of component id → count (e.g. `{ app: 2, cache: 1 }`). The engine is pure:
no DOM, no storage, no network, no randomness. The same inputs always produce the same result.

## 9. Visual direction (Designer owns the detail)

A dark mission-control console, not a SaaS dashboard. Near-black panels, 1px lines, amber accent,
monospace telemetry, restrained motion. No gradients, no glassmorphism, no emoji, no rounded-card
soup. See `docs/design/ui-spec.md` for tokens and layout.

## 10. Non-goals for Sprint 1

Accounts, multiplayer, leaderboards, AI tutoring, user-authored levels, backend persistence,
payments, native apps. Progress is local-only.

## 11. Definition of done for the sprint

- All five missions playable end-to-end on desktop and mobile.
- Every reference solution passes; at least one naive build per mission fails.
- `node --test tests/` green.
- No console errors; keyboard focus visible; `prefers-reduced-motion` respected.
- Deployed production URL serves the game, verified by a smoke test.
- GitHub release `v1.0.0` with notes and the live link.
