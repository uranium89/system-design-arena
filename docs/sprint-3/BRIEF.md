# Sprint 3: Replay pressure

Issue: #44
Status: implementation
Scope: UI and local progress. No engine formula changes.

## Goal

A cleared mission should ask a second question. The player can stress the same build, replay it with more traffic, or chase a clean run that fills a mastery track.

## Stress test

Shown only in a passing debrief. Uses the run build and the active level.

| Scenario | Change |
|---|---|
| 2x traffic | `baseRps * 2` |
| 5x traffic | `baseRps * 5` |
| Burst +50% | `burst * 1.5` |

The stress result is not scored and does not change progress. It shows `SURVIVES` with p99, or `FAILS` with the first failed check and its value against the target.

## Hard mode

Available after the mission has passed. The mission screen has a persistent toggle, and a passing debrief offers `Replay on hard`.

| Input | Standard | Hard |
|---|---:|---:|
| Base traffic | 1.0x | 1.2x |
| Budget | 1.0x | 1.1x |
| Cost requirement target | 1.0x | 1.1x |
| p99 target | unchanged | unchanged |

Hard mode uses a separate build cache key. A hard pass stores `hard[id] = true`. Hard runs never set `clean`.

Solvability check: all ten reference builds were evaluated in hard mode. Five pass unchanged; the other five are completed by an affordable addition, mainly the API gateway, within the hard budget.

## Clean run

A run is clean when all are true:

- The run passed.
- No hint was used on the attempt.
- No fix was applied to the build.
- The build is not in hard mode.
- Cost is at or below `parCost`.

Clean is one-way for the mission. It stores `clean[id] = true` and drives the mastery strip. A build that received a fix stays marked as fixed for that mission and mode until the build is cleared.

## Mastery

| Track | Patterns |
|---|---|
| Caching | cache-aside, read-scaling |
| Edge | cdn, media |
| Async | async, queue, fan-out, burst |
| Reliability | ha, replication, transactions, rate-limiting, geo, websockets, presence |
| Search | search, indexing |

Each track shows clean missions over missions that contain at least one of its patterns.

## Progress

Keep `sda.progress.v1`. Add `clean` and `hard` objects with default `{}`. Ignore unknown or non-true values. Reset clears both.

## Acceptance

- Stress test reports the first failing check.
- Hard mode stores a HARD badge and uses a separate build cache.
- Hinted and fixed builds cannot earn CLEAN.
- Old saves load without errors.
- 1280px and 360px select and debrief do not scroll horizontally.
