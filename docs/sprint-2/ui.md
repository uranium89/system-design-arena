# SDA Sprint 2 UI — Fix, Predict, Hint

Story SDA-012 (#24). Adds to `docs/design/ui-spec.md` (tokens §2–4, type §3, motion §9, a11y §10
are unchanged and binding). This file only specifies the new surfaces and the changes to existing
ones. Implementation: plain HTML/CSS/JS, no new dependency, no new token.

Design rule: **every new surface answers "what do I do next".** The fix card ends in a button, the
prediction ends in a verdict, the hint ends in an affordable addition.

## 1. Fix card (debrief)

Placement: inside `.debrief-panel`, between `.score-row` and the `REQUIREMENTS` section. It is the
first thing after the score, because it is the only actionable content in a failed debrief.

Structure — one block, `.fix-card`, `--surface-2`, 1px `--line-2`, `--r-1`, padding `--sp-4`,
and a 2px amber rail on the left edge (`--bw-accent`, inset, not the 4px verdict bar).

```
│ THE CHEAPEST FIX                       (eyebrow: mono micro, amber, +.12em)
│ + Read Cache ×1                                $250/mo   (rows: name fs-sm, cost mono xs)
│ DB read 2,850 → 712 QPS                         (delta: mono, after-value amber)
│ +$250 → $1,400/mo · PAR $1,400                (see §5 cost line)
│ Still missing: DB read · P99                    (partial variant only)
│ [ Apply fix & rerun ]  [ Run it again ]         (primary + ghost)
```

Variants:

- **complete** — eyebrow `THE CHEAPEST FIX`; 1–2 addition rows; one delta line (the metric that
  moved most, chosen by `delta.p99` then `dbReadQps`, `dbWriteQps`, `originRps`, `appCapacity`);
  no "still missing" row; primary button.
- **partial** — eyebrow `BEST NEXT MOVE`; same rows; delta line for the largest movement;
  `Still missing:` row with the failing labels from `unresolved`, each prefixed with a red 16px
  square marker and joined by ` · `; copy below the buttons: `This closes {n} of {total} checks.
  Rerun to see the next bottleneck.`; primary button still enabled — a partial move is progress.
- **absent** — `result.passed` or `found:false`. No card, no heading, no placeholder. When
  `found:false` on a failed run, the requirements section footer gains one muted line:
  `Nothing affordable within budget. Free up budget or remove a component to try again.`
  (`--fs-sm`, `--text-3`; not a card, not a heading).
- **dense** — two additions + long component names + a long `unresolved` list must wrap, never
  clip: addition cost right-aligned via `display:flex; justify-content:space-between;
  gap:var(--sp-3)` with `min-width:0` and `overflow-wrap:anywhere` on the name.

Button `Apply fix & rerun`: primary, 44px (52px under 768), full width under 480px, sits left of
the existing `Run it again` ghost at ≥480px. While applying: `Applying…`, `disabled`,
`aria-busy="true"`, then the debrief closes, the console repaints with the added node(s) and
telemetry, and the simulation starts. The node enter animation is the existing `--dur-2` fade.

Focus and announcement: focus the canvas panel heading (`h2` "Architecture", `tabindex="-1"`) on
close, then announce via `#result-status` (polite): `Fix applied. Added Read Cache. Rerunning.`
Applied runs are normal runs — no assisted tag, stars unchanged.

## 2. Prediction control (mission brief)

Placement: its own block, `.predict-block`, after the requirements block and before the sticky
`.run-bar` in the brief column. It belongs next to the failing checks it names, and it must be
reachable before `RUN SIMULATION`, so it does not go inside the collapsible checklist body.

Header row: `PREDICT THE FIRST FAILURE` (`--fs-micro`, `--text-3`, uppercase) on the left; a
`Clear` text button on the right, shown only when something is selected (44px hit box, `--fs-micro`
mono, `--text-2`).

Rows: one per currently failing requirement, `role="radiogroup"` with `aria-labelledby` on the
header. Each row is a 44px `role="radio"` button: 16px outlined square marker, label `--fs-sm`,
right value `2,850 / 2,500 QPS` mono `--fs-xs --text-3`, `role="radio" aria-checked`.

States:

| State | Treatment |
|---|---|
| no failing checks | block not rendered; no insight update |
| unselected (default) | row `--surface-1`, 1px `--line-1`, marker outlined `--line-2` |
| hover / focus | bg `--surface-2`, border `--line-2`, amber focus ring |
| selected | 2px amber left rail, `--tint-amber`, marker filled amber, `aria-checked="true"` |
| build changed | selection cleared silently in DOM; announce once `Prediction cleared.` |
| run started | rows become read-only (`aria-disabled`, `--text-3`), keep the selection visible |
| no prediction made | nothing recorded; `insight` untouched |

Roving tabindex: arrow keys move and select within the group, Tab leaves the group. Optional means
optional: selecting is never required to run, and `Clear` returns the group to unselected.

## 3. Hint button and panel

Button: in the requirements block header, right of `{n}/{total} PASSING`, before the mobile caret.
Visual is a ghost mono label `HINT` with a 1px `--line-1` border, but the target is 44×44. Disabled
(`--text-disabled`, `aria-disabled="true"`, no hover) when there are no failing checks, with
`aria-describedby` pointing to a hidden note: `No failing checks to hint on.`

Panel: existing modal shell (`--scrim`, max 560px, `--r-2`), title `HINT`, sub `Using a hint marks
this run ASSISTED and locks stars at 2.` Three stacked rows, each a disclosure:

```
01  FOCUS        ▸  names the first failing requirement + its why
02  CAPABILITY   ▸  names the lane and the capability it lacks
03  EXACT FIX    ▸  suggestFix, the addition(s) and the projected effect
```

- Row closed: `--surface-1`, 1px `--line-1`, 44px min, index mono `--text-3`, name mono
  `--fs-sm`, caret right. Row open: `--surface-2`, 2px amber left rail, body `--fs-sm --text-2`
  with inline mono for numbers, `padding: var(--sp-3) 0 var(--sp-3) var(--sp-4)`.
- Opening any row is the moment assisted is set: immediately flip the topbar chip (§4), once,
  even if the panel is then closed.
- Tier 3 when `found:false`: body reads `No single addition closes the gap within budget.` — no
  button, no dead end.
- Tier 3 when a candidate exists: body reuses the fix card's addition + delta rows, and adds a
  `Apply fix & rerun` button that closes the panel and behaves exactly as §1.
- One row open at a time is not enforced; opening rows 1 and 2 together is allowed and changes
  nothing extra (assisted is a boolean).
- Actions: `Got it` (ghost, closes). Esc closes. Focus trap on open, first focus = `01 FOCUS`.
  On close, focus returns to `HINT`. Closing without opening a row leaves the run unassisted.

## 4. Assisted label

Two places, one truth:

- **During the attempt** — a chip appended to `.topbar-stats`: `ASSISTED` (mono 11px, amber,
  1px amber border, `--r-1`, padding 2px 6px). Under 768px it collapses with the other stats to
  the same single mono line. It stays for the rest of the attempt; retry or mission start removes
  it. `aria-label="Assisted run — three star rating locked"`.
- **Debrief** — a label row directly under the star line in `.score-side`:
  `ASSISTED RUN · 3-STAR RATING LOCKED` (`--fs-micro`, `--text-3`, uppercase), and the stars
  render capped (`★★☆`) with `aria-label="2 of 3 stars, capped by hint use"`.

## 5. Cost vs par line

Debrief, inside `.score-row`, as its own row after the score/stars line, full width, mono
`--fs-xs`, `font-variant-numeric: tabular-nums`, `border-top: var(--bw) solid var(--line-1)`,
`padding-top: var(--sp-2)`.

- Over par: `BUILD $1,550 · PAR $1,400 · +$150 OVER` — delta in `--fail`.
- Under par: `BUILD $1,300 · PAR $1,400 · −$100 UNDER` — delta in `--pass`.
- Equal: `BUILD $1,400 · PAR $1,400 · AT PAR` — `--text-3`.
- Text never relies on colour: `OVER` / `UNDER` / `AT PAR` carry the meaning.
- 360px: wraps to two lines; the label halves never break mid-number (`white-space:nowrap` on
  each `$` segment).

## 6. Pattern tags

Component `.tag-pattern`: mono `--fs-micro`, uppercase, `--text-3`, 1px `--line-1`, `--r-1`,
padding 2px 6px, no fill, never interactive, `aria-hidden` not used (the text is meaningful).

- Mission select card: a `flex-wrap` row under `.mc-tagline`, above `.mc-meta`; gap `--sp-1`.
- Mission brief: a `flex-wrap` row directly under the mission title, above `.brief-copy`; same
  gap; slightly larger padding (3px 6px) to breathe next to the title.
- Locked cards render tags in `--text-disabled` with `--line-1` borders, same as the rest of the
  disabled card.
- Never truncate a tag; allow `+N` only if a tag row exceeds two lines, which the shipped strings
  never do (max 3 tags, longest `rate-limiting`).

## 7. Insight counter

Mission select header, `.select-stars` becomes a 3-line stack: ten mission glyphs (filled when
cleared), `{cleared} / 10 MISSIONS`, then `INSIGHT {correct}/{total}`. The topbar keeps the
`★ {stars} / 30` total.

- Rendered only when `total > 0`; otherwise the third line is absent, not `INSIGHT 0/0`.
- Style: mono `--fs-micro`, `--text-3`; numbers `--text-1`. `aria-label="Prediction accuracy:
  {correct} of {total} correct"`.
- 360px: header stacks, insight sits under the star label, left-aligned with the rest of the
  header; the row never forces horizontal scroll (it wraps under the title instead).

## 8. Ten-mission select

Same card, same states, ten of them. Header sub becomes `Ten systems. Ten ways to fall over.`
Mission label `{cleared} / 10 MISSIONS`; the topbar keeps `★ {n} / 30`. Ten glyphs at `--fs-lg`
wrap to a second line under 480px — set `flex-wrap` and `letter-spacing: 3px` under 768px so the
glyph row never overflows.

| Width | Grid | Notes |
|---|---|---|
| 1280 (≥1100) | `repeat(4, minmax(0,1fr))` inside 1180 wrap, gap 16 → 4/4/2 | last row 2 cards, left-aligned, no stretch |
| 768 (768–1099) | `repeat(3, minmax(0,1fr))`, gap 16 → 4/3/3 | card min-height 160; tag row may wrap to 2 lines |
| 360 (≤767) | `1fr` | card min-height auto, 172px floor; tags on one wrapped row |

- Order is m1→m10 in DOM, row-major. Lock chain: m6 unlocks on m5 pass, m7 on m6, … m10 on m9.
  Locked card: `--text-disabled`, `LOCKED` tag in `.mc-foot`, `disabled` + `aria-disabled`,
  footer copy `Clear {previous title} to unlock`.
- Card footer keeps `{peakRps} RPS peak · ${budget}/mo · {n} checks`; stars right, `aria-label`
  unchanged.
- Horizontal overflow gate: `html,body{overflow-x:hidden}`, every grid child `min-width:0`,
  no fixed width > 320px. Verified at 360 with zero scroll.

## 9. Focus, live regions, targets, motion

Focus order (mission): skip link → topbar → brief (title, narrative, tags, facts, `HINT`,
checklist, `PREDICT` group, `Clear`) → canvas → telemetry (`tabindex="-1"`) → library → run bar.
Debrief: verdict (heading) → score → cost line → fix card rows/buttons → requirements →
lesson → actions. Modal (hint): title → tiers 1–3 → `Got it`; trap held.

- Live regions: `#checklist-live` (polite) also announces `Prediction cleared.` and
  `Hint used. This run is assisted — stars capped at 2.`; `#result-status` (assertive) announces
  the failure line plus `Prediction correct` / `Prediction wrong, first failure {label}`, and
  `Fix applied.` on rerun. Telemetry stays `aria-live="off"`.
- Targets: every new control ≥ 44×44 — predict rows and `Clear` are 44 tall, `HINT` is 44×44,
  hint tier rows 44 min, fix buttons 44 (52 on mobile), tag chips are not controls.
- Motion: fix card enters with the existing staggered 40ms fade as part of the debrief sections;
  amber rail on fix card and opened hint tier draws top→bottom `--dur-2`; no pulse, no shake,
  no infinite loop.
- `prefers-reduced-motion: reduce`: no rail draw, no stagger — card and tier bodies render
  immediately; all other §9 behaviour of the base spec applies.
- `prefers-contrast: more`: fix card and hint rows take 2px borders and drop `--tint-amber`.
- Forced colors: rails become `Highlight`; cost deltas keep their words.

## 10. Copy deck (new strings only)

Fix card
- `THE CHEAPEST FIX` · `BEST NEXT MOVE`
- Addition row: `+ {name} ×{count}` / `${cost}/mo`
- Delta line: `{metric} {before} → {after} {unit}` (e.g. `DB read 2,850 → 712 QPS`)
- `Still missing: {label} · {label}`
- `+$250 → $1,400/mo · PAR $1,400`
- `This closes {n} of {total} checks. Rerun to see the next bottleneck.`
- `Nothing affordable within budget. Free up budget or remove a component to try again.`
- `Apply fix & rerun` → `Applying…`

Prediction
- `PREDICT THE FIRST FAILURE` · `Clear`
- `Prediction cleared.`
- Debrief: `PREDICTION · {label} — CORRECT` / `PREDICTION · {label} — WRONG, FIRST MISS {label}`
- Select: `INSIGHT {correct}/{total}` · aria `Prediction accuracy: {correct} of {total} correct`

Hints
- `HINT` · panel title `HINT`
- Sub: `Using a hint marks this run ASSISTED and locks stars at 2.`
- `01 FOCUS` · `02 CAPABILITY` · `03 EXACT FIX` · `Got it`
- Tier 1 body: `{label} is the first check to fail: {why}`
- Tier 2 body: `Look at the {LANE} lane — {capability} is the bottleneck.`
- Tier 3 fallback: `No single addition closes the gap within budget.`
- Disabled note: `No failing checks to hint on.`
- Live: `Hint used. This run is assisted — stars capped at 2.`

Assisted
- Chip `ASSISTED` · aria `Assisted run — three star rating locked`
- Debrief `ASSISTED RUN · 3-STAR RATING LOCKED` · stars aria `2 of 3 stars, capped by hint use`

Select
- `Ten systems. Ten ways to fall over.` · `{n} / 30 STARS`
- Locked footer `Clear {previous title} to unlock`

## 11. Out of scope

No new components, tokens, icon set, score animation, sharing, or tutorial rewrite. Hints and
predictions never change score or unlock state; only the assisted flag caps stars.
