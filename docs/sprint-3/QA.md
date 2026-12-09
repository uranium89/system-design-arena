# Sprint 3 QA

Date: 2026-12-09
Build: PR #45
Verdict: READY

## Automated

- `node --check js/app.js` clean.
- `node --check js/data.js` clean.
- `node --check js/engine.js` clean.
- `node --test tests/` 33 passed, 0 failed.

## Browser checks

| Check | Result |
|---|---|
| Fresh save opens How to play, then mission select with mastery at 0/10 | PASS |
| Standard m1 reference build passes with 100/100 and 3 stars | PASS |
| Passing standard run shows `CLEAN RUN` and `CLEAN` mission badge | PASS |
| Mastery updates from 0/10 to 1/10 and CACHING to 1/4 | PASS |
| Stress 2x reports p99 310 / 250 ms | PASS |
| Stress 5x reports DB read 4,275 / 2,500 QPS | PASS |
| Burst +50% reports p99 310 / 250 ms | PASS |
| Hard mode toggle shows +20% traffic, $1,760 budget, clears build | PASS |
| Hard m1 reference build passes and shows HARD chip | PASS |
| Hard pass stores HARD badge and does not set CLEAN | PASS |
| `Replay on hard` from a normal debrief starts hard mode | PASS |
| Hinted m2 run passes, stays assisted, and does not set CLEAN | PASS |
| Applied-fix m1 run passes but does not set CLEAN | PASS |
| Leaving and re-entering the fixed build still does not set CLEAN | PASS |
| Old save without `clean` or `hard` loads with 0 clean and no errors | PASS |
| Select at 1280px: no horizontal overflow, 5 mastery columns | PASS |
| Select at 360px: no horizontal overflow, 2 mastery columns | PASS |
| Debrief at 360px: no horizontal overflow, stress buttons fit | PASS |
| Hard toggle is 44px tall and 220px wide at 360px | PASS |

## Notes

- The headless browser paused `requestAnimationFrame` in a background tab during one apply-fix rerun. `Skip` completed the run and the debrief opened correctly. This is a harness behavior, not a product failure. The normal focused browser path completes the 1.2s animation.
- Requirement and lesson density in the debrief is unchanged from v1.1.0. The stress card adds one section above the requirement list and the modal remains scrollable.

## Not covered

- Real mobile Safari and Firefox.
- Screen-reader pass across all three hint tiers.
- Hard-mode completion for all ten missions in the UI. Engine checks covered the reference build and an affordable fix for each mission.
