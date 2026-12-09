# SDA-010 — Sprint 2 product copy and acceptance criteria

Status: locked for Sprint 2 · Owner: Product Owner
Source: `docs/sprint-2/BRIEF.md` and `docs/sprint-2/missions.reference.js`. Every number below is
copied from those files. If this deck disagrees with the brief, the brief wins and this file is fixed.
`<...>` marks a runtime value; it never ships literally. Units: `$` with thousands separators, no
decimals; `RPS`, `QPS`, `jobs/s`, `ms` as shown on the requirement row.

## 1. Mission copy deck (m6–m10)

### m6 — Code Drop
Base 700 RPS · read 0.98 · burst 4× · budget $2,000 · par $1,700 · p99 ≤ 300ms · media yes
Patterns: `cdn`, `cache-aside`
Brief: "A pastebin for AI prompts just went viral. Snippets are immutable, reads are relentless, and the budget is small."
Lesson: "Immutable snippets are perfect cache and CDN candidates. At 2,800 peak RPS the origin sees 1,120 RPS after the CDN's 60% offload; the read cache removes 75% of the remaining reads, so Postgres sees 274 QPS. Without either layer, the origin or the primary fails."

### m7 — Notification Fanout
Base 900 RPS · read 0.20 · burst 6× · budget $3,000 · par $2,400 · p99 ≤ 500ms · media no
Patterns: `queue`, `async`, `fan-out`
Brief: "A product launch queues ten million push notifications. The send must survive the spike without dropping a message."
Lesson: "A 6× notification burst is a queue problem, not an app-server problem. The queue smooths 4,320 write RPS down to 1,440; workers drain it at 2,000 jobs/s. NoSQL gives the write capacity, and the app tier only needs to accept the enqueue."

### m8 — Ride Match
Base 1,400 RPS · read 0.70 · burst 5× · budget $2,600 · par $2,400 · p99 ≤ 120ms · media no
Patterns: `geo`, `cache-aside`, `ha`
Brief: "A ride-hailing app expands to a new city. Driver locations must be fresh, matches must be instant, and a zone failure cannot stop dispatch."
Lesson: "Driver locations are read-heavy and latency-sensitive. The cache serves 75% of location reads, keeping Postgres at 1,225 QPS; four app servers cover 7,000 RPS, and the replicated store makes one zone failure survivable."

### m9 — Payment Ledger
Base 600 RPS · read 0.30 · burst 4× · budget $2,800 · par $1,950 · p99 ≤ 250ms · media no
Patterns: `transactions`, `replication`, `queue`
Brief: "A checkout ledger must record every payment exactly once. Fraud checks can wait; the ledger cannot lose a cent."
Lesson: "Payments need a durable primary and a replica, not eventually consistent shortcuts. The queue moves fraud checks off the request path and smooths 1,680 write RPS to 840, inside the primary's 1,200 write ceiling. The replica is the failover, not a read-scaling trick."

### m10 — Global Video
Base 1,200 RPS · read 0.95 · burst 6× · budget $2,600 · par $2,200 · p99 ≤ 400ms · media yes
Patterns: `media`, `cdn`, `async`
Brief: "A video platform launches globally. Every view is a CDN hit, every upload needs transcoding, and the origin must stay small."
Lesson: "Video is CDN economics: 7,200 peak RPS becomes 2,880 at the origin after the edge offload, and the cache cuts metadata reads to 684 QPS. The queue and worker are for transcoding uploads; they never sit in the playback path."

## 2. Pattern labels

Display rule: uppercase the tag and render `-` as a space — `cache-aside` → `CACHE-ASIDE`,
`rate-limiting` → `RATE LIMITING`, `fan-out` → `FAN-OUT`, `websockets` → `WEBSOCKETS`. Tags render in
declaration order, mono, one row per mission card and brief. No tag is renamed, merged, or dropped.

Tag sets, verbatim: m1 `cache-aside`, `read-scaling` · m2 `cdn`, `media` · m3 `queue`, `burst`,
`rate-limiting` · m4 `websockets`, `presence`, `ha` · m5 `search`, `indexing`, `cache-aside` ·
m6–m10 as listed in §1.

## 3. New-surface copy

### 3.1 Fix card — complete (failed run, fix flips every check)
Heading: `THE CHEAPEST FIX`
Body: "Add <name> for <$cost>." · pair: "Add <name> + <name> for <$cost>."
Delta: "Cost +<$costDelta>"
Projected: "<metric label> <before> → <after> <unit>" (e.g. "DB read 2,850 → 712 QPS")
Action: `Apply fix & rerun`

### 3.2 Fix card — partial (failed run, nothing completes)
Heading: `BEST NEXT MOVE`
Body, delta, projected, and action identical to 3.1. Add: "Still missing: <label>, <label>."
Never claim the move completes the run. If a move resolves every check it is a complete card, not this.

### 3.3 Prediction
Control label: `PREDICT`
Helper: "Which check fails first?"
Rows: one per currently failing requirement, showing its label; selection is optional and toggles off.
Verdict, correct: "Prediction: <label> — correct"
Verdict, wrong: "Prediction: <label> — wrong. First failure: <label>."
Correct means the selected check id equals `result.failures[0]`. No effect on score, stars, or unlock.

### 3.4 Hints
Button: `HINT` · panel title: `HINTS` · panel note: "Any hint caps this attempt at 2 stars."
Tier 1 — `1 · FOCUS`: "<first failing label> — <why>."
Tier 2 — `2 · CAPABILITY`: "Look at the <LANE> lane: <capability>." (e.g. "Look at the DATA lane: the read path is the bottleneck.")
Tier 3 — `3 · EXACT FIX`: "Add <name> for <$cost>. <metric> <before> → <after> <unit>."
Tier 3, partial: same line plus "Still missing: <label>, <label>." Tier 3, no affordable move:
"No affordable addition closes the gap." Tiers can be opened in any order; opening any tier marks the attempt assisted.

### 3.5 Assisted run
Debrief label, verbatim: `ASSISTED RUN · 3-STAR RATING LOCKED`
Shown whenever the attempt used any hint, even if the raw score is 100.

### 3.6 Insight counter
Mission select, only when total > 0: `INSIGHT <correct>/<total>`. Hidden at `0/0`. Never shown on the
debrief. Increments only on runs where a prediction was made.

### 3.7 Cost vs par
Debrief line: "You $<cost> · Par $<parCost>". Brief format example: "You $1,550 · Par $1,400" (format
only; live values are the evaluated build cost and the mission's `parCost`).

## 4. Acceptance criteria

### SDA-013 — suggestFix and the five new missions
1. `js/engine.js` exposes `suggestFix(level, build, components)` returning `found`, `complete`,
   `additions[{ id, name, count, cost }]`, `costDelta`, `result`, `delta`, `unresolved`, `reason`;
   the browser and Node exports both resolve it.
2. Already-passing build returns `{ found: false, reason: 'already passing' }`; no exception.
3. Enumeration covers every affordable one- and two-component addition, honours each component's
   `max` and the mission budget, and allows two of the same component only where `max` permits.
4. Selection prefers a complete candidate; ties break by lowest `costDelta`, then fewest additions,
   then declaration order. With no complete candidate it returns the most passing checks, then lowest
   cost, sets `complete: false`, and lists still-failing labels in `unresolved`.
5. No affordable candidate returns `found: false` with a reason; removals are never suggested.
6. `evaluate` output and the existing test suite are unchanged.
7. `js/data.js` contains m6–m10 exactly as `docs/sprint-2/missions.reference.js` (narrative, baseRps,
   readRatio, burst, budget, parCost, p99Target, media, patterns, referenceBuild, requirements,
   lesson) and `patterns` on m1–m10 exactly as §2.
8. Tests cover single (m1 no cache), pair (m3 no queue/worker), partial, none affordable, already
   passing, and determinism; all five reference builds score 100/100 with 3 stars; one naive build
   per new mission fails; `node --test tests/` and `node --check` pass.
9. Pure engine: no DOM, storage, network, randomness, or clock; edits only in `js/**` and `tests/**`.

### SDA-014 — Sprint 2 game UI
1. Mission select renders ten cards with pattern labels, a 30-star total, the existing unlock chain,
   and `INSIGHT <correct>/<total>` only when total > 0.
2. `sda.progress.v1` loads unchanged; `insight` defaults to `{ correct: 0, total: 0 }`; corrupt or
   partial progress falls back cleanly without losing unrelated best scores.
3. Mission brief shows the pattern row, a HINT button, and a PREDICT control only when at least one
   check fails, with one selectable row per failing requirement.
4. Changing the build clears the prediction. A run records the selected check id only when one was
   chosen; no failures means no control and no insight change.
5. Debrief prints "Prediction: <label> — correct" when the id equals `result.failures[0]`, otherwise
   the wrong line naming the first failure. Predictions never alter score, stars, or unlock.
6. Insight increments `correct` and `total` together on every predicted run and persists across
   reload; selecting no row leaves both unchanged.
7. Hints expose the three tiers; tier 3 calls `window.SDA_ENGINE.suggestFix`; tiers are unavailable
   when every check passes; opening any tier marks the attempt assisted.
8. Assisted attempts display and persist at most 2 stars even at score 100, with the 3.5 label;
   starting or retrying starts a fresh, unassisted attempt, and an unassisted run can still earn 3.
9. Debrief shows `THE CHEAPEST FIX` for a complete suggestion and `BEST NEXT MOVE` plus
   "Still missing: …" for a partial one, each with the additions, cost delta, and one projected
   metric; a passed run or no affordable move shows no fix section.
10. `Apply fix & rerun` preserves the rest of the build, adds the component(s), closes the debrief,
    updates the console, starts the simulation, and does not mark the run assisted.
11. Debrief always shows "You $<cost> · Par $<parCost>".
12. At 360px, 768px, and 1280px there is no horizontal overflow; new controls are keyboard reachable,
    focus-visible, and at least 44px tall on mobile; reduced motion still reaches the debrief.

## 5. Edge cases

- **No affordable fix.** `found: false`; no fix section. Tier 3 says "No affordable addition closes
  the gap." Never propose removals or an over-budget build.
- **No database.** Every database requirement fails at 0 capacity. A cheap addition may be partial,
  so the card must be `BEST NEXT MOVE`, never `THE CHEAPEST FIX`, until the build passes.
- **Budget exhausted.** Identical to no affordable fix: no card, no apply button, live spend and
  cost-vs-par still report the real over/at-budget numbers.
- **Hint after a pass.** HINT is unavailable when no check fails; no tier opens, the attempt stays
  unassisted, and a clean run remains eligible for 3 stars.
- **Prediction with no failures.** No PREDICT control, no stored prediction, no `insight` change.
- **Assisted run, then clean retry.** The assisted cap applies only to the attempt that opened a
  hint. A fresh retry starts unassisted; an unassisted 3-star result replaces a stored assisted 2.
- **Already passing build.** `suggestFix` returns `found: false, reason: 'already passing'`; the
  debrief shows no fix section and no apply action.
- **Prediction wrong.** Debrief names the actual first failure; score, stars, and unlock are unchanged.
