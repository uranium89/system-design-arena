# System Design Arena — Sprint 1 Story Cards

Status: locked for Sprint 1 · Owner: Product Owner
Source of truth: `docs/BRIEF.md`. Every number below is copied from §4–§7 and must not drift.
These cards define product intent only. No code, tokens, or architecture decisions live here.

Sprint goal: five missions playable end-to-end, deterministic scoring, progress in `localStorage`.

---

## SDA-001 — Lock the product definition

**Outcome.** One agreed product definition any agent can build against without guessing.
**Deliverables.** `docs/product/prd.md`, this file.

**Acceptance criteria**
1. PRD states problem, target player, loop, success metrics, and non-goals.
2. Every number in the PRD matches `docs/BRIEF.md` §4–§7 exactly.
3. The 90-second loop is described in six steps: select, brief, build, simulate, debrief, progress.
4. Non-goals list accounts, multiplayer, leaderboards, AI tutoring, user-authored levels, backend
   persistence, payments, and native apps.
5. Five mission cards exist here, each mapping to one brief row.
6. Copy is final: no placeholders, no "TBD", no invented metrics.

**Edge cases.** A story that needs a number the brief does not define is escalated, never invented.
If PRD and brief disagree, the brief wins and the PRD is corrected.

**Evidence.** Both file paths; a note that no product decision changed a brief number (expected: none).

---

## SDA-002 — Architecture and engine contract

**Outcome.** A written contract for `js/data.js` and `js/engine.js` that the engine and UI can be built
against independently, with the pure-function boundary fixed.
**Deliverable.** `docs/architecture/**`.

**Acceptance criteria**
1. Documents the engine shape: `evaluate(level, build, components)` returning passed, score, stars,
   requirementScore, efficiencyScore, checks[], metrics{}, failures[].
2. Metrics list includes peakRps, originRps, appCapacity, dbReadQps, dbWriteQps, dbReadCap, dbWriteCap,
   dbUtil, p99, cost, budget, remaining, searchQps, socketCapacity, workerCapacity, dbLabel.
3. Each `checks[]` entry carries id, label, pass, value, target, unit, detail.
4. States the purity rule: no DOM, no storage, no network, no clock, no randomness.
5. States dual export: `window.SDA_ENGINE` in the browser, `module.exports` in Node.
6. Explains the "stronger capacity wins" rule when both Postgres and NoSQL are present; both still cost.
7. States that a missing database gives 0 capacity and fails every database check.
8. Records one ADR: plain ES2020, no framework, no build step.

**Edge cases.** A build referencing an unknown component id is treated as count 0, not an error.
Counts above a component's max are rejected at purchase time by the UI; the engine still computes them.
Floating-point equality in checks uses the stated `≤` targets with no hidden epsilon.

**Evidence.** Contract sections cited by path; a table mapping each metric to its brief formula.

---

## SDA-003 — UI specification

**Outcome.** A designer-owned spec that turns the brief's visual direction into tokens, layout, and
interaction rules the frontend can implement without inventing style.
**Deliverable.** `docs/design/ui-spec.md`.

**Acceptance criteria**
1. Defines a dark mission-control palette: near-black panels, 1px lines, amber accent; no gradients,
   glassmorphism, emoji, or rounded-card soup.
2. Specifies the three-column desktop game layout: left brief/checklist/run, centre EDGE/COMPUTE/DATA
   canvas with fixed CLIENT node, right component library grouped by lane.
3. Specifies the telemetry strip: peak handled, DB load, p99, spend.
4. Specifies the four screens: mission select, mission, debrief, how to play.
5. Mobile: single column brief → canvas → library; run button always reachable; no horizontal scroll at
   360px. Breakpoints checked at 360, 768, 1280.
6. Focus states visible; interactive targets ≥ 44px; `prefers-reduced-motion` respected.
7. Type scale and spacing tokens are named and finite; monospace for telemetry.

**Edge cases.** Long component names truncate without breaking the lane. A locked mission card still
shows its title and star row. Debrief overlay traps focus and restores it on close.

**Evidence.** Spec path; screenshots or a checklist at the three widths; a token table.

---

## SDA-004 — Deterministic engine and data

**Outcome.** A pure engine and canonical data that reproduce the brief's formulas exactly.
**Deliverables.** `js/data.js`, `js/engine.js`, `tests/**`.

**Acceptance criteria**
1. `js/data.js` exposes components, missions, requirement definitions, and copy; no logic.
2. All 13 components carry the brief's cost, max count, lane, and effect verbatim.
3. All 5 missions carry baseRps, readRatio, burst, budget, p99Target, media, concurrent verbatim.
4. `evaluate` implements §5 formulas line for line and returns the §8 shape.
5. Scoring: requirementPoints = 80 × passed/total; efficiencyPoints = round(20 × clamp((budget − cost) /
   (budget − parCost), 0, 1)); score = round(sum); stars = passed ? (score ≥ 90 ? 3 : 2) : 0.
   An empty build scores 0.
6. `passed` is true only when every check passes; `failures` lists failing check ids in order.
7. Same mission + same build returns byte-identical output across repeated and cross-process runs.
8. Tests prove each reference solution passes and at least one naive build per mission fails.
9. Node test suite is green; `node --check` passes on both files.

**Edge cases.** Empty build: no apps, no DB → p99 includes the +120 and +150 penalties, all capacity
checks fail, score is 0. Both sql and nosql: stronger capacity per axis, cost counts both, the weaker is
waste. Queue with zero writes still adds +10ms. Over-budget builds still evaluate and report cost.

**Evidence.** Green `node --test tests/`; a fixture table of mission → build → score for the five
reference solutions and five naive failures.

---

## SDA-005 — Game UI and persistence

**Outcome.** The playable browser game: build, live telemetry, simulate, debrief, progress, all on the
engine with no backend.
**Deliverables.** `index.html`, `styles.css`, `js/app.js`, `assets/**`.

**Acceptance criteria**
1. Mission select shows brand, total stars, five cards with best stars and locked/unlocked state, how to
   play, and reset progress.
2. Brief panel shows narrative, traffic profile, budget, and a live requirement checklist.
3. Adding/removing components updates live metrics (peak handled, DB load, p99, spend) before launch.
4. Purchase enforces each component's max count and shows cost against budget.
5. Simulate plays a short traffic animation, then opens the debrief.
6. Debrief shows PASSED/FAILED, score /100, stars, one row per requirement with actual value, target and
   miss, the mission lesson, and retry / next / missions.
7. Passing unlocks the next mission; best score and stars persist in `localStorage`; reset clears them.
8. Reduced motion replaces the animation with a static state; focus is visible; targets ≥ 44px.
9. Full playthrough at 360, 768, 1280 with no horizontal scroll and no console errors.

**Edge cases.** Fresh browser with no saved progress starts at mission 1 unlocked. Corrupt stored
progress falls back to a clean state without crashing. Retry after a fail preserves the last build so
the player can adjust one component. Locked missions are not launchable by keyboard or click.

**Evidence.** Playable URL; a scripted playthrough of all five reference solutions; screenshots at the
three widths; a note that storage keys and reset were exercised.

---

## Mission briefs and failure lessons

Copy is final. Numbers match §6. Each brief is the in-game narrative; each lesson is the debrief
paragraph shown after a run.

### M1 — URL Shortener · base 1,500 RPS · read 0.95 · burst 2× · budget $1,600 · p99 ≤ 250ms

**Brief.** "A link shortener just hit the front page of Hacker News. Keep redirects fast and the
database alive." Traffic peaks at 3,000 RPS and almost all of it is reads.
Checks: peak capacity ≥ 3,000 RPS; DB read load ≤ 2,500 QPS; p99 ≤ 250ms; cost ≤ $1,600.
Reference solution: `lb, app×2, cache, sql` = $1,400.

**Failure lesson.** "Redirects are almost all reads, so the database is the bottleneck. Without a read
cache, 3,000 peak RPS at a 0.95 read ratio puts 2,850 queries per second on Postgres and blows the
2,500 QPS limit. A cache removes 75% of those reads before they arrive. A load balancer is what lets
your second app server count at all."

### M2 — Photo Drop · base 1,200 RPS · read 0.85 · burst 3× · budget $2,200 · p99 ≤ 350ms

**Brief.** "A photo-sharing app launches. Every image is being served by the app tier. Get the bytes off
the origin and keep the feed responsive." Traffic peaks at 3,600 RPS with images on every request.
Checks: `cdn` + `object` present; origin peak ≤ 2,000 RPS; DB read load ≤ 1,000 QPS; p99 ≤ 350ms; cost ≤
$2,200.
Reference solution: `cdn, object, lb, app×2, cache, sql` = $1,700.

**Failure lesson.** "Serving images from the app tier means the origin absorbs the whole 3,600 RPS peak
and misses the 2,000 RPS limit. The CDN cuts origin peak to 40% before your servers see it and shaves
20ms off the media path; object storage is where the bytes belong. The cache then takes 75% of the
remaining reads off Postgres."

### M3 — Flash Sale · base 1,500 RPS · read 0.40 · burst 8× · budget $3,900 · p99 ≤ 400ms

**Brief.** "A checkout system meets an 8× spike. Orders must survive; bots must not." Traffic peaks at
12,000 RPS, with a much higher write share than usual.
Checks: `gateway` present; `queue` + `worker` present with worker capacity ≥ smoothed writes; peak
capacity ≥ 12,000 RPS; DB write load ≤ write capacity; p99 ≤ 400ms; cost ≤ $3,900.
Reference solution: `gateway, lb, app×6, nosql, queue, worker` = $3,450.

**Failure lesson.** "An 8× spike is two problems at once. A big slice of the traffic is bots: the API
gateway drops 15% before it reaches compute. The rest is a write burst that would flatten a single
primary, so the queue smooths writes to 2× base and the workers drain them at 2,000 jobs per second
each. Skip the gateway and you pay for compute you did not need; skip the queue and your writes
become the outage."

### M4 — Realtime Chat · base 1,000 RPS · read 0.50 · burst 3× · budget $3,400 · p99 ≤ 150ms

**Brief.** "20,000 people are typing. Presence must be instant, messages must land, and one dead box
cannot take the room down." Long-lived sockets, 3,000 RPS peak, and a 150ms ceiling.
Checks: socket capacity ≥ 20,000; `cache` present (presence); peak capacity ≥ 3,000 RPS; reliability
(`lb` + ≥2 app servers + replicated store); p99 ≤ 150ms; cost ≤ $3,400.
Reference solution: `ws×3, lb, app×2, cache, nosql` = $2,800.

**Failure lesson.** "Chat is held open, not requested. Three WebSocket servers carry 24,000 sockets
against the 20,000 needed; presence lives in the cache so it is not a database read. Without a load
balancer only one app server counts, so 3,000 RPS of messages collapses to 2,000 of capacity, and a
single unreplicated store means one dead box takes the room down. The 150ms target leaves no room for
a database on the hot path."

### M5 — Global Search · base 4,000 RPS · read 0.90 · burst 4× · budget $5,000 · p99 ≤ 500ms

**Brief.** "200 million documents, 16,000 peak queries, and an index that cannot go stale." Traffic peaks
at 16,000 RPS; search is only part of it, and the index must stay fresh under writes.
Checks: `search` present with query load ≤ 5,000 QPS; freshness (`search` + `queue` + `worker`); peak
capacity ≥ 16,000 RPS; DB read load ≤ read capacity; DB write load ≤ write capacity; p99 ≤ 500ms; cost ≤
$5,000.
Reference solution: `lb, app×8, cache, sql, replica, search, queue, worker` = $4,050.

**Failure lesson.** "Search is the product, so the index is not optional: at 30% of origin traffic it
sees 4,800 queries per second, just inside the 5,000 limit. Ninety percent of the remaining traffic is
reads, which is why the cache and replica exist; without them, 14,400 read QPS buries Postgres. The
queue and workers are what keep the index current while the sale runs."

---

## Cross-story rules

1. Any number in a story, test, or screen that disagrees with `docs/BRIEF.md` is a defect in that file.
2. A story ships only when its evidence row exists and a reviewer has recorded a verdict.
3. If a fix needs another role's file, open a defect instead of editing across ownership.
