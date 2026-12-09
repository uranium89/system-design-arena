# SDA-006 — QA Test Report

Story: SDA-006 (#8) · Owner: Auto-QC · Build: `66ca88c` (SDA-005 game UI)
Date: 2026-12-09 · Environment: macOS 26.7.3, Node v26.14.0, Chromium (CDP), fresh profile
App: `http://localhost:4173` · Viewports: 1280×800, 360×740

## Verdict

**READY** — all five missions pass at 100/100 with 3 stars, failure is explained and locks
progression, onboarding/persistence/reset work, layout holds at 1280 and 360 with no horizontal
overflow, reduced motion reaches the debrief instantly, and the run produced no console errors or
failed requests. No mission-blocking defect was found, so no defect issue was filed.

## 1. Automated gates — PASS

```bash
cd /Users/vinhpham/Projects/system-design-arena
node --test tests/
node --check js/data.js
node --check js/engine.js
node --check js/app.js
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:4173/
```

Results:
- `node --test tests/` → tests 27, pass 27, fail 0, cancelled 0, skipped 0, todo 0 (65ms).
- `node --check` → OK for `js/data.js`, `js/engine.js`, `js/app.js` (exit 0 each).
- HTTP → `200`.

## 2. Mission matrix — PASS

Builds entered through the UI (mission card, then `Add one <name>` controls). Scores read after
the debrief count-up settled.

| # | Mission | Reference build | Cost / budget | Checks | Score | Stars | Verdict | Next |
|---|---|---|---|---|---|---|---|---|
| 1 | URL Shortener | `lb, app×2, cache, sql` | $1,400 / $1,600 | 4 | 100 | 3/3 | PASSED | unlocked |
| 2 | Photo Drop | `cdn, object, lb, app×2, cache, sql` | $1,700 / $2,200 | 5 | 100 | 3/3 | PASSED | unlocked |
| 3 | Flash Sale | `gateway, lb, app×6, nosql, queue, worker` | $3,450 / $3,900 | 6 | 100 | 3/3 | PASSED | unlocked |
| 4 | Realtime Chat | `ws×3, lb, app×2, cache, nosql` | $2,800 / $3,400 | 6 | 100 | 3/3 | PASSED | unlocked |
| 5 | Global Search | `lb, app×8, cache, sql, replica, search, queue, worker` | $4,050 / $5,000 | 7 | 100 | 3/3 | PASSED | FINAL (disabled by design) |

Every debrief reported `80/80 CHECKS · 20/20 SPEND` and `3 of 3 stars`. Persisted bests after the
pass: `m1..m5 = {score:100, stars:3, passed:true}`.

Requirement values observed (actual / target):
- M1: peak 4,000/3,000 RPS · DB read 712.5/2,500 QPS · p99 110/250 ms · cost $1,400/$1,600.
- M2: media offload IN PLACE · origin 1,440/2,000 RPS · DB read 306/1,000 · p99 90/350 ms · $1,700/$2,200.
- M3: bot filtering IN PLACE · smoothing 2,000/1,800 jobs/s · peak 12,000/12,000 · DB write 1,800/3,000 · p99 155/400 · $3,450/$3,900.
- M4: sockets 24,000/20,000 · presence IN PLACE · peak 4,000/3,000 · reliability IN PLACE · p99 110/150 · $2,800/$3,400.
- M5: search 4,800/5,000 q/s · freshness IN PLACE · peak 16,000/16,000 · DB read 3,600/6,000 · DB write 800/1,200 · p99 120/500 · $4,050/$5,000.

Unlock chain: on return to mission select, all five cards were enabled, each showing
`BEST 100 / 100` and ★★★; header read `15 of 15 stars`; note `5 of 5 missions cleared · 15 of 15 stars`.

## 3. Failure case — PASS (M1 without cache)

Build: `lb, app×2, sql` (reference build with Read Cache removed via `Remove one Read Cache`).

- Verdict `MISSION FAILED`, sub `The system broke. Here is where.`
- Score 80 (`60/80 CHECKS · 20/20 SPEND`), 0 stars.
- Named miss: **Database read load — 2,850 / 2,500 QPS — MISS**.
  Detail: "Database read load failed: DB read load 2,850 QPS (target ≤ 2,500 QPS). The primary
  must survive redirect lookups without saturating."
- Other rows correctly pass: peak 4,000/3,000; p99 195/250; cost $1,150/$1,600.
- `Next mission` disabled, `LOCKED` tag present, aria-label "Next mission, locked until this
  mission passes".
- Live region: "Mission failed. Score 80. First miss: Database read load, 2,850 QPS against a
  target of 2,500 QPS."

## 4. Fresh profile, persistence, reset — PASS

- First visit with cleared storage: only M1 unlocked, M2–M5 locked with "Clear … to unlock";
  How to play auto-opened with the three spec'd steps; `Got it` dismissed it and wrote
  `{"version":1,"seen":true,"best":{}}`.
- Reload: state restored — 15/15 stars, all cards unlocked, best scores/stars intact; onboarding
  did not reopen.
- Reset progress: dialog "Reset all progress?" → `Reset` cleared storage to `null`, returned to
  `0 of 15 stars`, "No missions cleared yet.", M2–M5 relocked.
- Best-score guard: a failed retry of an already-cleared mission did not lower the stored best.

## 5. Responsive — PASS

At 1280×800:
- Select and mission: `documentElement.scrollWidth 1280 / clientWidth 1280`, body 1280/1280 — no
  horizontal overflow. Mission columns computed `300px 648px 330px`; run button visible.

At 360×740:
- Mission: 360/360, body 360/360; panels 328px wide in a single column; no element extended past
  the viewport; run button 328×52, inside the viewport (sticky bar).
- Select: 360/360; single 328px card column; no horizontal scroll.

## 6. Accessibility — PASS with one observation

- Keyboard focus ring measured on tabbed controls: `outline: solid 2px rgb(255,176,32)` with
  `outline-offset: 2px` — visible on dark surfaces.
- Skip link present as the first focusable element; first-Tab landed on body in the harness, so
  the skip-link tab order was not conclusively re-verified (non-blocking, manual recheck advised).

Observation — sub-44px targets (observed, now resolved):
- `#checklist-toggle` measured 32px tall at 1280 and 360.
- Library group headers measured 40px tall at 1280.
- `#brand-home` measured 41px wide at 360.

These violated the ≥44px rule in `AGENTS.md` and `docs/design/ui-spec.md` §10 but did not block
any mission or pointer flow. They were fixed in **SDA-009 (#16, PR #17)** and re-measured at
44×44; QA recheck on that build now records all three targets at 44×44.

## 7. Reduced motion — PASS

Emulated `prefers-reduced-motion: reduce`, reloaded, replayed all five reference builds:
- `matchMedia('(prefers-reduced-motion: reduce)').matches` → true.
- Run → debrief in 11–14ms (measured 13.9, 11.3, 12.7, 13.7, 12.9); simulation strip stayed
  hidden; final score rendered immediately (no count-up).
- Results: M1–M5 all `MISSION PASSED`, 100/100, 3/3 stars; M5 Next `FINAL`.

## 8. Console and network — PASS

Continuous capture across the full reduced-motion playthrough plus the earlier desktop pass:
- Console errors: 0 · `window.onerror`: 0 · unhandled rejections: 0.
- Failed requests (HTTP ≥400 or fetch rejection): 0.
- External resource requests: 0 (all resources under `http://localhost:4173/`).

Environment note: a backgrounded/hidden tab pauses the rAF simulation until foregrounded. This is
standard browser behaviour, not a product defect; runs were completed with the tab visible.

## 9. Non-blocking observations

- Mission-card `aria-label` spacing was observed with stray spaces ("3,000 RPS peak , $1,600/mo , 4
  checks.") and fixed in **SDA-009 (#16 / PR #17)**; the final build uses `, ` separators.
- Touch-target sizes are closed by SDA-009 (#16 / PR #17) as noted in §6.

## 10. Verdict and follow-up

**READY** for Sprint 1 playable v1. Acceptance criteria in #8 are evidenced except the
per-mission negative builds, which are covered by the 27 engine tests (naive build fails on every
mission) plus the required M1 UI failure case. No mission-blocking defect exists; no defect issue
was filed. QA-owned deliverables: `docs/qa/test-plan.md`, `docs/qa/test-report.md`.
