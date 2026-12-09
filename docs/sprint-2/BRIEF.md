# System Design Arena — Sprint 2 Brief

Status: locked for Sprint 2 · Theme: **Make failure teach** · Owner: Scrum Master + Product Owner
Source of truth for Sprint 2. Sprint 1 rules in `docs/BRIEF.md` still apply unless this file
overrides them.

## 1. Goal

Sprint 1 shipped a playable game. Sprint 2 makes failure a lesson and doubles the content:

1. **Fix-the-miss** — after a failed run, show the cheapest component change that would flip the
   checks, with the projected metrics, and let the player apply it and rerun.
2. **Predict-the-bottleneck** — before a run, let the player predict which check will fail first;
   track prediction accuracy locally. No effect on mission score.
3. **Hints** — three escalating hints; any hint marks the run assisted and caps stars at two.
4. **Five new missions** (m6–m10) with pattern tags, for ten total. No new component types.

Success: a player who fails any mission can see a concrete, affordable fix; a returning player has
ten missions and a reason to replay for unassisted three-star runs.

## 2. Fix-the-miss (engine + debrief)

Add a pure function to `js/engine.js`:

```js
suggestFix(level, build, components) -> {
  found: boolean,            // at least one affordable candidate exists
  complete: boolean,         // candidate flips every check
  additions: [{ id, name, count, cost }],
  costDelta: number,
  result: <full evaluate() result of the candidate build>,
  delta: { cost, appCapacity, originRps, dbReadQps, dbWriteQps, p99 },
  unresolved: [requirement labels still failing],
  reason: string             // when found is false
}
```

Rules:

- If the current build already passes, return `{ found: false, reason: 'already passing' }`.
- Enumerate every affordable addition of **one or two components**, respecting each component's
  `max` and the mission budget. Adding two of the same component is allowed only if `max` permits.
- Prefer a complete candidate; among complete candidates choose the lowest `costDelta`, then the
  fewest additions, then declaration order.
- If nothing completes, return the candidate with the most passing checks, then the lowest cost.
  Set `complete: false` and list the still-failing requirement labels in `unresolved`.
- If no candidate is affordable, return `found: false` with a reason. Do not suggest removals.
- Deterministic: same inputs, same suggestion. No DOM, storage, network, randomness, or clock.
- Keep the existing `evaluate` output unchanged. Existing tests must stay green.

Debrief UI:

- Failed run, `complete`: a **THE CHEAPEST FIX** section naming the addition(s), the cost delta, and
  the key projected metric (e.g. “DB read 2,850 → 712 QPS”). Button **Apply fix & rerun**.
- Failed run, partial: a **BEST NEXT MOVE** section with the same shape, plus “Still missing: …”.
- Passed run, or no affordable move: no fix section.
- Apply fix & rerun preserves the rest of the build, adds the component(s), closes the debrief,
  updates the console, and starts the simulation. The applied run is a normal run; it is not
  marked assisted.
- The debrief also shows the **cost of the current build vs par** (e.g. “You $1,550 · Par $1,400”)
  so the player can see the optimization gap.

## 3. Predict-the-bottleneck

- When the live build has at least one failing check, the mission brief shows a **PREDICT** control:
  one selectable row per currently failing requirement. Selecting one is optional.
- Changing the build clears the prediction.
- On run, the run records the selected check id. The prediction is correct when it equals
  `result.failures[0]` (the first failing check in check order).
- The debrief shows **Prediction: <label> — correct / wrong**; on a wrong prediction it names the
  first failure. No mission-score change.
- Progress stores `insight: { correct, total }`, incremented only when a prediction was made.
  Mission select shows `INSIGHT <correct>/<total>` when total > 0.
- If the build has no failing checks, there is no prediction control and no insight update.
- Predictions never affect stars, score, or unlock state.

## 4. Hints

- A **HINT** button sits with the requirements block. It opens a three-tier panel:
  1. **Focus** — names the first failing requirement and repeats its `why`.
  2. **Capability** — names the lane and capability the first failure needs (for example “Look at
     the DATA lane: the read path is the bottleneck”).
  3. **Exact fix** — uses `suggestFix`; names the addition(s) and the projected effect.
- Using any tier sets the current attempt to **assisted** for the rest of that attempt.
- Assisted runs cap displayed and persisted stars at **2**, even when the raw score is 100. The
  debrief shows “ASSISTED RUN · 3-STAR RATING LOCKED”.
- Starting a mission or retrying starts a fresh, unassisted attempt. Using no hints keeps the run
  eligible for three stars.
- Hints are unavailable when there are no failing checks.
- Tier 2 may use the suggested fix's component lane when one exists; otherwise use the failing
  check's data (`label`, `why`, and the requirement's `conditions`).

## 5. Five new missions

All use the Sprint 1 component economy and formulas. Existing mission ids m1–m5 are unchanged.
Add pattern tags to every mission (m1–m10). New missions carry a `patterns` array.

| id | title | base RPS | read | burst | budget | par | p99 | media | patterns | reference build |
|---|---|---|---|---|---|---|---|---|---|---|
| m6 | Code Drop | 700 | 0.98 | 4× | $2,000 | $1,700 | 300ms | yes | cdn, cache-aside | cdn, object, lb, app×2, cache, sql |
| m7 | Notification Fanout | 900 | 0.20 | 6× | $3,000 | $2,400 | 500ms | no | queue, async, fan-out | lb, app×3, nosql, queue, worker |
| m8 | Ride Match | 1,400 | 0.70 | 5× | $2,600 | $2,400 | 120ms | no | geo, cache-aside, ha | lb, app×4, cache, nosql |
| m9 | Payment Ledger | 600 | 0.30 | 4× | $2,800 | $1,950 | 250ms | no | transactions, replication, queue | lb, app×2, sql, replica, queue, worker |
| m10 | Global Video | 1,200 | 0.95 | 6× | $2,600 | $2,200 | 400ms | yes | media, cdn, async | cdn, object, lb, app×2, cache, sql, queue, worker |

Requirements:

- **m6 Code Drop** — `cdn` + `object` present; origin peak ≤ 1,200 RPS; DB read ≤ 800 QPS;
  p99 ≤ 300ms; cost ≤ $2,000.
- **m7 Notification Fanout** — `queue` + `worker` present, worker capacity ≥ smoothed writes;
  peak capacity ≥ 5,400 RPS; DB write ≤ write capacity; p99 ≤ 500ms; cost ≤ $3,000.
- **m8 Ride Match** — `cache` present; peak capacity ≥ 7,000 RPS; DB read ≤ 2,500 QPS;
  p99 ≤ 120ms; reliability (`lb` + at least 2 app servers + `ha` ≥ 1); cost ≤ $2,600.
- **m9 Payment Ledger** — `queue` + `worker` present, worker capacity ≥ smoothed writes;
  reliability (`lb` + at least 2 app servers + `ha` ≥ 1); peak capacity ≥ 2,400 RPS;
  DB write ≤ write capacity; p99 ≤ 250ms; cost ≤ $2,800.
- **m10 Global Video** — `cdn` + `object` present; origin peak ≤ 3,000 RPS; `queue` + `worker`
  present; peak capacity ≥ 3,000 RPS; DB read ≤ 1,500 QPS; p99 ≤ 400ms; cost ≤ $2,600.

All five reference builds must score 100/100 and three stars. Each must have a naive build that
fails at least one requirement. The validated arithmetic is reproduced in
`docs/sprint-2/missions.reference.js`; use that as the data source of truth.

### Mission copy

**m6 — Code Drop.** “A pastebin for AI prompts just went viral. Snippets are immutable, reads are
relentless, and the budget is small.”
Lesson: “Immutable snippets are perfect cache and CDN candidates. At 2,800 peak RPS the origin
sees 1,120 RPS after the CDN's 60% offload; the read cache removes 75% of the remaining reads, so
Postgres sees 274 QPS. Without either layer, the origin or the primary fails.”

**m7 — Notification Fanout.** “A product launch queues ten million push notifications. The send
must survive the spike without dropping a message.”
Lesson: “A 6× notification burst is a queue problem, not an app-server problem. The queue smooths
4,320 write RPS down to 1,440; workers drain it at 2,000 jobs/s. NoSQL gives the write capacity,
and the app tier only needs to accept the enqueue.”

**m8 — Ride Match.** “A ride-hailing app expands to a new city. Driver locations must be fresh,
matches must be instant, and a zone failure cannot stop dispatch.”
Lesson: “Driver locations are read-heavy and latency-sensitive. The cache serves 75% of location
reads, keeping Postgres at 1,225 QPS; four app servers cover 7,000 RPS, and the replicated store
makes one zone failure survivable.”

**m9 — Payment Ledger.** “A checkout ledger must record every payment exactly once. Fraud checks
can wait; the ledger cannot lose a cent.”
Lesson: “Payments need a durable primary and a replica, not eventually consistent shortcuts. The
queue moves fraud checks off the request path and smooths 1,680 write RPS to 840, inside the
primary's 1,200 write ceiling. The replica is the failover, not a read-scaling trick.”

**m10 — Global Video.** “A video platform launches globally. Every view is a CDN hit, every upload
needs transcoding, and the origin must stay small.”
Lesson: “Video is CDN economics: 7,200 peak RPS becomes 2,880 at the origin after the edge offload,
and the cache cuts metadata reads to 684 QPS. The queue and worker are for transcoding uploads;
they never sit in the playback path.”

Pattern tags for existing missions:

- m1 `cache-aside`, `read-scaling`
- m2 `cdn`, `media`
- m3 `queue`, `burst`, `rate-limiting`
- m4 `websockets`, `presence`, `ha`
- m5 `search`, `indexing`, `cache-aside`

## 6. UI surfaces

- **Mission select:** ten cards; each shows its pattern tag(s) in addition to the current meta.
  Header/star total updates automatically (10 × 3 = 30). New missions follow the unlock chain.
- **Mission brief:** pattern tag row; PREDICT control when failing checks exist; HINT button.
- **Debrief:** fix section (or best next move), prediction verdict, cost vs par, assisted label.
- **Progress:** existing `sda.progress.v1` data must load unchanged. Add `insight` with default
  `{ correct: 0, total: 0 }`; new missions are locked until the previous mission passes. Best
  stars from assisted runs are capped at 2.
- **Responsive:** 360px, 768px, 1280px still have no horizontal overflow. The new controls must be
  keyboard reachable and at least 44px tall on mobile.

## 7. Non-goals

Accounts, leaderboards, daily challenge, endless mode, level editor, new component types, backend,
AI grading. Sprint 3 will pick those up.

## 8. Definition of done

- All ten missions playable; all five new reference builds pass at 100/100 with 3 stars; one naive
  build per new mission fails.
- `node --test tests/` green, including `suggestFix` and the new mission fixtures.
- Fix-the-miss applies a suggestion and reruns from the UI; prediction and insight persist across
  reload; hints cap stars at 2; unassisted runs can still reach 3.
- QA verdict READY on desktop and 360px; deployed production URL; release v1.1.0.
