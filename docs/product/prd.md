# System Design Arena — Product Requirements Document

Status: locked for Sprint 1 · Owner: Product Owner
Source of truth: `docs/BRIEF.md`. This document restates the product for the sprint. If a line here
disagrees with the brief, the brief wins and this document is corrected.

## 1. Problem

System-design practice is mostly passive. An engineer reads a chapter, watches a talk, or draws a
diagram that nobody runs. The bill, the p99, and the database never push back, so the lesson stays
abstract and the first real traffic spike is the first real test.

System Design Arena makes practice a mission. The player is the architect on call. Each mission gives a
product, a traffic profile, a monthly infrastructure budget, and non-negotiable requirements. The player
buys components, assembles an architecture across edge, compute, and data lanes, watches live telemetry,
runs a deterministic traffic simulation, and gets a scored debrief that names the metric that failed.

**One-line pitch:** Traffic is the enemy. Budget is the constraint. Design the system that survives.

## 2. Target player

- Software engineers and architects preparing for system-design interviews.
- Engineers on call who already know RPS, p99, read/write ratios, and why a database falls over.
- Players who want a short session: about 90 seconds on mission 1, 3–5 minutes on mission 5.
- Anyone with a browser. No account, no install, no backend; open the page and play.

## 3. Product promise

- The game is winnable but not trivially so: a naive build fails at least one requirement on every
  mission, and most missions have more than one valid architecture.
- Failure is informative, never punitive: the debrief names the metric, the target, and the miss.
- Every requirement is deterministic and explainable; the same build and mission always produce the
  same score and metrics.
- The game is complete in one sitting: five missions, a score out of 100, and stars kept between
  sessions.

## 4. The loop

1. **Mission select** — five missions, best stars, locked/unlocked state, total stars, how to play, and
   reset progress.
2. **Brief** — narrative, traffic profile, budget, and a live requirement checklist.
3. **Build** — add components from the library; live metrics show the consequences before launch.
4. **Simulate** — a short traffic animation, then the debrief.
5. **Debrief** — PASSED or FAILED, score out of 100, stars, pass/fail per requirement with the exact
   number that failed, and a one-paragraph lesson. Retry or advance.
6. **Progress** — best score and stars persist in the browser.

Target pace: mission 1 in about 90 seconds; mission 5 in 3–5 minutes.

## 5. Mission set

| # | id | title | base RPS | read ratio | burst | budget | p99 target | media | concurrent |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `m1` | URL Shortener | 1,500 | 0.95 | 2× | $1,600 | 250ms | no | — |
| 2 | `m2` | Photo Drop | 1,200 | 0.85 | 3× | $2,200 | 350ms | yes | — |
| 3 | `m3` | Flash Sale | 1,500 | 0.40 | 8× | $3,900 | 400ms | no | — |
| 4 | `m4` | Realtime Chat | 1,000 | 0.50 | 3× | $3,400 | 150ms | no | 20,000 |
| 5 | `m5` | Global Search | 4,000 | 0.90 | 4× | $5,000 | 500ms | no | — |

Mission 1 is the tutorial in disguise; mission 5 is the full system. Each mission's narrative and
failure lesson live in `docs/product/stories.md` and use the same numbers as this table.

## 6. What the player buys

Thirteen components across three lanes:

- **Edge** — CDN, load balancer, API gateway.
- **Compute** — app server, WebSocket server, worker pool.
- **Data** — read cache, Postgres primary, read replica, NoSQL cluster, message queue, object storage,
  search index.

Each component has a monthly cost, a maximum count, and one clear effect. Spend is the sum of selected
component costs; multiples count multiple times. The client is fixed and free. Costs, capacities, and
effects are canonical in `docs/BRIEF.md` §4 and are not re-tuned in copy, UI, or tests.

## 7. Simulation, scoring, and progression

- The simulation is deterministic: no randomness, no clock, no network. The same mission and build
  always produce the same metrics, checks, score, and stars.
- Requirements are pass/fail and equally weighted inside the 80-point requirement score.
- Efficiency adds up to 20 points against the mission's par spend:
  `round(20 × clamp((budget − cost) / (budget − parCost), 0, 1))`.
- `score = round(requirement points + efficiency points)`, from 0 to 100.
- `stars = passed ? (score >= 90 ? 3 : 2) : 0`.
- An empty build scores 0, even though the budget check passes trivially.
- A mission is passed only when every requirement passes. Passing unlocks the next mission.
- Best score and stars persist; reset progress is available from mission select.
- A missing database has zero capacity and fails every database check. If both Postgres and NoSQL are
  present, the stronger capacity wins on each axis and both still cost money.

## 8. Success metrics

Sprint 1 is successful when all of the following are demonstrably true:

1. All five missions play end-to-end on desktop and at 360px with no horizontal scroll.
2. Mission 1 reaches a result in about 90 seconds; mission 5 takes 3–5 minutes.
3. Every reference solution in `docs/BRIEF.md` §6 passes; at least one naive build per mission fails.
4. Repeated runs of the same build and mission return identical metrics, checks, score, and stars.
5. A failed run names the metric, the actual value, the target, and the miss; a passed run shows the
   lesson.
6. A full playthrough produces no console errors; focus is visible; reduced motion is respected.
7. The game loads with no account, no backend, and no network request beyond its own static assets.
8. Shipped copy is final: no placeholders, no fake metrics, no unfinished text.

## 9. Non-goals for Sprint 1

Accounts, multiplayer, leaderboards, AI tutoring, AI grading, user-authored levels, backend persistence,
payments, and native apps. Progress is local-only.

## 10. Decisions and conflicts

No product decision in this document changes a number or rule in `docs/BRIEF.md`. Where the brief is
silent, this document does not invent a metric; the brief remains the only source for costs, capacities,
mission numbers, and scoring. Any conflict found during review is escalated to the Scrum Master rather
than resolved by editing the brief.
