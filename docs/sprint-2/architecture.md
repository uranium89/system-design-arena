# SDA-011 — Sprint 2 engine and state model

Status: design · Owner: Solution Architect · Source: `docs/sprint-2/BRIEF.md` §2–§5, issue #23.
Scope: `js/engine.js` (suggestFix), `js/app.js` state, `sda.progress.v1`. No UI layout here.

## 1. suggestFix contract

```js
suggestFix(level, build, components) -> {
  found: boolean,        // >=1 affordable candidate improves the build
  complete: boolean,     // candidate passes every requirement
  additions: [{ id, name, count, cost }],  // cost = count * def.cost
  costDelta: number,     // sum of additions' cost
  result: EvaluateResult | null,  // evaluate() of the patched build
  delta: { cost, appCapacity, originRps, dbReadQps, dbWriteQps, p99 } | null,
  unresolved: [string],  // labels of candidate's failing checks, check order
  reason: string         // '' when found, else why not
}
```
Rules: pure (no DOM, storage, network, randomness, clock); `evaluate()`'s shape untouched; `delta`
= candidate metric − current metric per key. `found:false` ⇒ `additions:[]`, `costDelta:0`,
`result:null`, `delta:null`, `complete:false`, `unresolved` = current failing labels, `reason` set.
Already passing ⇒ `found:false`, `reason:'already passing'`, `unresolved:[]`. No affordable
improving candidate ⇒ `found:false`, `reason:'no affordable fix'`.

## 2. Candidate enumeration

Baseline `base = evaluate(level, build, components)`; `currentCost = base.metrics.cost`;
`currentPassed = checks.length - failures.length`. A candidate adds one or two total units:
1. singles — `[{id, count:1}]` per component.
2. same-id double — `[{id, count:2}]` where `max` allows `existing+2`.
3. distinct pair — `[{id:i,count:1},{id:j,count:1}]` for `i < j`.

Valid iff `existingCount(id) + addCount <= def.max` for every addition. Affordable iff
`currentCost + costDelta <= level.budget` (a candidate landing exactly on budget is affordable).
Removals are never suggested. An **improving** candidate strictly raises `passedCount` above
`currentPassed` (complete candidates always do); candidates that pass no more checks are
discarded, so a cheap no-op (`cdn` $150 on a non-media mission) can never be offered as a fix.

Enumeration order — the final tie-break — is fixed: singles by component index → same-id doubles
by index → distinct pairs by `(i,j)` ascending. Index = declaration order in `js/data.js`.

## 3. Selection and tie-breaks

Evaluate every valid, affordable candidate with `evaluate(level, patchedBuild, components)`.
Complete set (`result.passed`): lowest `costDelta` → fewest additions (entry count) → earliest
enumeration order. Partial set (no complete candidate), among improving candidates: highest
`passedCount` → lowest `costDelta` → fewest additions → earliest enumeration order; set
`complete:false` and `unresolved` = chosen candidate's failing labels. Empty improving set ⇒
`{found:false, reason:'no affordable fix'}`. Costs are integers, so `costDelta` ties are exact;
`additions[].cost = count * def.cost`, `name = def.name`.

## 4. Pseudocode

```
function suggestFix(level, build, components):
  defs = indexComponents(components); base = evaluate(level, build, components)
  if base.passed: return notFound('already passing', [])
  curCost = base.metrics.cost; curPassed = base.checks.length - base.failures.length
  best = null; bestKey = null
  for cand in enumerate(base, defs):            # order per §2
    if not validMax(cand, defs, build): continue
    if curCost + cand.cost > level.budget: continue
    res = evaluate(level, patch(build, cand), components)
    passedCount = res.checks.filter(pass).length
    if passedCount <= curPassed: continue       # must improve
    key = res.passed ? [0, cand.cost, cand.entries, cand.order]
                     : [1, -passedCount, cand.cost, cand.entries, cand.order]
    if bestKey == null or key < bestKey: best, bestKey = {cand,res,passedCount}, key
  if best == null: return notFound('no affordable fix', base.failures.labels)
  return { found:true, complete:best.res.passed, additions:best.cand.additions,
           costDelta:best.cand.cost, result:best.res,
           delta: diff(best.res.metrics, base.metrics),
           unresolved: best.res.failures.map(labelOf), reason:'' }
```
`patch(build, cand)` returns a new object (`counts[id] = (build[id]||0) + addCount`, others
copied); inputs are never mutated. `key < bestKey` is ascending lexicographic.

## 5. Worked example — m1 single (cache)

m1: baseRps 1500, read 0.95, burst 2, budget $1,600. Build `{lb:1, app:2, sql:1}` (reference
minus cache): cost $1,150, score 80, `failures=[m1-db-read]`; peak 3,000 RPS, dbRead 2,850 QPS
(limit 2,500), p99 195ms.
- `+cache` $250 → dbRead 712.5, p99 110, cost $1,400, passes all → complete, Δ$250.
- `+gateway` $300 → dbRead 2,422.5, p99 205, cost $1,450, passes → complete, Δ$300.
- `+replica` $300 → dbRead stays 2,850 (target literal 2,500) → still fails.
- cheapest pairs ≥ $300 (two $150 parts) cannot pass; no pair beats $250.

Result: `additions:[{id:'cache', name:'Read Cache', count:1, cost:250}]`, `costDelta:250`,
`complete:true`, `delta:{cost:+250, dbReadQps:-2137.5, p99:-85, ...}`, `unresolved:[]`.

## 6. Worked example — m3 pair (queue + worker)

m3: baseRps 1500, read 0.4, burst 8, budget $3,900. Build `{gateway:1, lb:1, app:6, nosql:1}`
(reference minus queue/worker): cost $2,950, score 73, `failures=[m3-queue, m3-db-write]`; origin
10,200 RPS, dbWrite 6,120 QPS (cap 3,000), p99 205ms, smoothedWrites 1,800.
`m3-queue` needs queue **and** worker present, so no single unit completes it: `+queue` leaves
`[m3-queue]`, `+worker` leaves both. `+queue(+$300) +worker(+$200)` → dbWrite 1,800 ≤ 3,000,
workerCapacity 2,000 ≥ 1,800, queue+worker present, p99 155, cost $3,450 → complete, Δ$500.
Result: `additions:[{queue,$300},{worker,$200}]`, `costDelta:500`, `complete:true`,
`delta:{cost:+500, dbWriteQps:-4320, p99:-50, ...}`, `unresolved:[]`.

## 7. UI state machine (`js/app.js`)

Per-attempt state (in memory, reset on start/retry): `attempt = { missionId, build,
prediction: null|checkId, assisted: false }`. Derived each render: `failing =
evaluate(...).failures` (check order). Controls gate on `failing.length > 0`.

| Event | prediction | assisted | notes |
|---|---|---|---|
| MISSION_START | null | false | fresh attempt |
| RETRY | null | false | build kept; fresh attempt |
| BUILD_CHANGE | null | unchanged | any add/remove clears prediction |
| PREDICT_SELECT(id) | id if id ∈ failing else null | unchanged | only when failing>0 |
| HINT_TIER(n) | unchanged | **true** | any tier (1,2,3) sets assisted |
| RUN | id frozen into run | — | `correct = prediction === failures[0]` |
| DEBRIEF_OPEN | — | — | fix section iff `!result.passed && fix.found` |
| APPLY_FIX_RERUN | null | unchanged | merge additions, close debrief, rerun |
| RELOAD | — | — | attempt dropped; progress reloaded |

Rules: PREDICT renders only when `failing.length > 0`, selection optional. HINT hidden/disabled
when `failing.length === 0`; opening **any** tier sets `assisted=true` for the attempt. Tier 3
calls `suggestFix`; tier 2 prefers the suggested component's lane, else the first failing check's
`label`/`why`/`conditions`. On RUN the prediction is written into the run record before scoring;
`insight.total` increments only if a prediction was made, `insight.correct` only if it matched
`failures[0]`. Stars: `displayed = assisted ? min(raw,2) : raw`; persisted value uses the same
cap; debrief shows `ASSISTED RUN · 3-STAR RATING LOCKED` when `assisted && raw === 3`.
APPLY_FIX_RERUN is a normal run — it does **not** set `assisted`, clears `prediction` (build
changed), re-renders the console, closes the debrief, starts simulation. Predictions never feed
score, stars, or unlock; they only update `insight`.

## 8. `sda.progress.v1` migration

Current shape (keys unchanged): `{ version:1, seen:boolean, best:{ [id]:{score,stars,passed} } }`.
Add one key, keep version `1`:
`{ version:1, seen, best:{...}, insight:{ correct:0, total:0 } }`.
`loadProgress()`: keep the existing parse/clamp guards and every validated `best[id]` unchanged;
`insight = parsed.insight && finite(object)` → clamp `correct ≤ total`, both ≥ 0 ints, else
default `{correct:0,total:0}`. Unknown/missing new missions stay absent from `best` → locked by the
existing chain. `saveProgress()` writes `insight` with `seen`/`best`. Assisted runs persist capped
stars (≤2) into `best[id].stars` so the cap survives reload; `score` keeps the raw value. Migration
is additive and backward-safe: a v1 blob without `insight` loads as `{0,0}` and re-saves with it.

## 9. Test matrix (`node --test tests/`)

| # | Test | Fixture / assertion |
|---|---|---|
| T1 | single | m1 `{lb,app,sql}` → `cache`, Δ$250, complete |
| T2 | pair | m3 `{gateway,lb,app:6,nosql}` → queue+worker, Δ$500, complete |
| T3 | partial | no ≤2-unit fix passes → `complete:false`, `unresolved` non-empty |
| T4 | none affordable | budget-exhausted build → `found:false`, `no affordable fix` |
| T5 | already passing | reference build → `found:false`, `already passing` |
| T6 | determinism | call twice deep-equal; input build unmutated |
| T7 | max respected | component at `max` never in `additions` |
| T8 | budget boundary | candidate equal to budget is affordable |
| T9 | m6–m10 reference | each 100/100, 3 stars, `passed` |
| T10 | m6–m10 naive | each fails ≥1 requirement |
| T11 | predict correct | `prediction === failures[0]` → insight `correct+1,total+1` |
| T12 | predict wrong | mismatch → `total+1`, `correct` unchanged |
| T13 | no prediction | insight untouched |
| T14 | hint cap | assisted 100-score run → stars 2, persisted 2 |
| T15 | unassisted | no hint, score ≥90 → stars 3 |
| T16 | progress round-trip | save→load keeps best+insight; legacy blob → `{0,0}` |
| T17 | purity | `node --check js/engine.js`; no DOM/storage in engine |

## 10. Risks

- **Hint text drift** — copy paraphrasing engine state rots if numbers are literals. Derive tier-3
  from `suggestFix.delta`, tier-2 from `check.detail`; never hard-code.
- **Two-component fix as default answer** — cost ordering may hide that one change is the lesson.
  Complete+cheapest is checked first (singles usually win, see m1); QA reviews each suggestion vs
  its lesson.
- **Score/star confusion** — `score` stays raw while `stars` caps for assisted runs (100 shown with
  2 stars). Mitigation: explicit `3-STAR LOCKED` label; persist both; never recompute stars at load.
- **Partial no-op** — without §2's improving filter a cheap zero-effect part could be offered;
  covered by T3.
- **Perf** — `O(n^2)` (~100 evaluates for n≈13) per failed debrief is negligible; recompute only
  on a failed run, not per render.
- **Progress corruption** — malformed `insight` could poison totals; clamp on load, default on
  parse failure (T16).
