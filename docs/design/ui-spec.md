# SDA UI Spec — Mission Control Console

Story SDA-003 (#5). Source of truth for visual + interaction detail; product numbers live in
`docs/BRIEF.md`. Implementable in plain HTML/CSS/JS, no build step, local fonts only.

Status: ready for build · Owner: Designer · Rev 1

## 1. Direction

A dark mission-control console: near-black panels, 1px hairlines, one amber signal colour,
monospace for every number, flat surfaces. No gradients, glassmorphism, emoji, drop shadows,
rounded-card soup, or icon toppers. Hierarchy comes from surface steps, type scale, and spacing —
never from decoration. Motion is short, functional, and optional.

## 2. Colour tokens

| Token | Hex | Use |
|---|---|---|
| `--bg` | `#0A0B0D` | Page / console backdrop |
| `--surface-1` | `#101216` | Panels, topbar, columns |
| `--surface-2` | `#16191F` | Hover rows, inputs, telemetry cells |
| `--surface-3` | `#1C2027` | Pressed, active tab, node body |
| `--line-1` | `#262B33` | Default 1px border / divider |
| `--line-2` | `#3A414C` | Hover border, emphasised divider |
| `--text-1` | `#E6E8EC` | Primary text, metric values |
| `--text-2` | `#9BA3AF` | Secondary, labels, prose |
| `--text-3` | `#7C8798` | Meta, captions, units (AA-safe muted) |
| `--text-disabled` | `#5A6270` | Disabled only (WCAG-exempt) |
| `--amber` | `#FFB020` | Accent, selection, primary action, focus |
| `--amber-dim` | `#D98E0B` | Amber hover / pressed |
| `--amber-ink` | `#0A0B0D` | Text on amber fills |
| `--pass` | `#3FB950` | Pass marker, passed verdict |
| `--fail` | `#F85149` | Fail marker, failed verdict, over-budget |
| `--warn` | `#D29922` | Near-limit telemetry (within 10%) |
| `--tint-amber` | `rgba(255,176,32,.08)` | Selected row/node wash |
| `--tint-pass` | `rgba(63,185,80,.08)` | Pass row wash |
| `--tint-fail` | `rgba(248,81,73,.08)` | Fail row wash |
| `--scrim` | `rgba(10,11,13,.92)` | Modal overlay (flat, no blur) |

Contrast evidence (WCAG 2.1, computed): text-1/bg 16.05 · text-1/s1 15.28 · text-2/bg 7.74 ·
text-2/s1 7.37 · text-3/s1 5.16 · amber/bg 10.77 · amber/s1 10.25 · amber-ink/amber 10.77 ·
pass/s1 7.38 · fail/s1 5.59 · warn/s1 7.43 · line-1/bg 1.38 (decorative only).
All text pairs ≥ 4.5:1; large text and UI borders ≥ 3:1.

## 3. Typography

| Token | Stack |
|---|---|
| `--font-ui` | `ui-sans-serif, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif` |
| `--font-mono` | `ui-monospace, "SF Mono", SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace` |

| Token | Size / line | Tracking | Weight | Use |
|---|---|---|---|---|
| `--fs-micro` | 11 / 16 | +.12em, uppercase | 600 | Lane labels, tags, table headers, units |
| `--fs-xs` | 12 / 16 | +.04em, mono | 500 | Meta rows, card stats, checklist values |
| `--fs-sm` | 13 / 20 | 0 | 400 | Library rows, buttons, dense copy |
| `--fs-base` | 14 / 22 | 0 | 400 | Brief prose, lessons |
| `--fs-md` | 16 / 24 | −.01em | 600 | Section + card titles |
| `--fs-lg` | 20 / 28 | −.01em | 600 | Column headings, telemetry values |
| `--fs-xl` | 28 / 34 | −.02em | 600 | Mission title, screen titles |
| `--fs-2xl` | 40 / 44 | −.02em | 700 | Debrief verdict |
| `--fs-hero` | 64 / 64 | −.03em | 600 | Score readout |

Rule: prose = UI sans; every number, unit, label, tag, button, lane name, and metric = mono.
Numeric readouts use `font-variant-numeric: tabular-nums`.

## 4. Space, border, radius, depth

Spacing scale (4px base): `--sp-1` 4, `--sp-2` 8, `--sp-3` 12, `--sp-4` 16, `--sp-5` 20,
`--sp-6` 24, `--sp-8` 32, `--sp-10` 40, `--sp-12` 48, `--sp-16` 64.

Borders: `--bw` 1px hairline; `--bw-accent` 2px amber (selected node / verdict bar). Never
thicker than 2px. Radius: `--r-0` 0 (panels, lanes, canvas), `--r-1` 2px (tiles, buttons, tags),
`--r-2` 3px (modal). No pill radii. Shadows: `none` — depth = surface step + 1px line.
Focus: `outline: 2px solid var(--amber); outline-offset: 2px` (also on dark fills).

Z-index: `--z-sticky` 10, `--z-topbar` 20, `--z-scrim` 40, `--z-debrief` 50, `--z-toast` 60.

## 5. Desktop layout (≥ 1100px)

```
┌ TOPBAR 56px: SDA // MISSION 01 · URL SHORTENER ─── 6/6 CHECKS · $940 LEFT · ★★☆ ┐
│ BRIEF 320px        │ CANVAS minmax(420,1fr)        │ LIBRARY 300px            │
│ narrative          │ CLIENT (fixed)                │ EDGE  ▸ 3 items          │
│ traffic facts 2×2  │ EDGE    [tiles…]              │ COMPUTE ▸ 3 items        │
│ checklist (live)   │ COMPUTE [tiles…]              │ DATA  ▸ 7 items          │
│ [RUN SIMULATION]   │ DATA    [tiles…]              │                          │
│ sticky bottom      │ telemetry strip 64px          │ scrolls independently    │
└────────────────────┴───────────────────────────────┴──────────────────────────┘
```

- Shell: `height:100dvh; display:grid; grid-template-rows:56px 1fr; overflow:hidden;`
  body grid `grid-template-columns:320px minmax(420px,1fr) 300px; gap:1px; background:var(--line-1)`.
  Each column paints `--surface-1`; the 1px gap is the divider. Column padding `--sp-4`.
- Left column: brief (title `--fs-xl`, prose `--fs-base`), traffic facts as 2×2 mono cells,
  requirement checklist, then run button pinned `position:sticky; bottom:0` inside a
  `--surface-1` footer with top hairline. Run button full width, 48px tall.
- Centre: canvas panel `display:flex; flex-direction:column`. Client node at top, then three
  lanes. Lane = header (`--fs-micro`) + flex-wrap node row, `min-height:96px`, separated by
  hairlines. Telemetry strip 4 equal cells, `--surface-2`, 1px gaps.
- Right column: library grouped by lane; group header sticky at `top:0` inside the scroll area;
  rows 56px min, add control 44×44 at row end.
- Only columns scroll (`overflow-y:auto; overscroll-behavior:contain`); page never scrolls.
  `scrollbar-color: var(--line-2) transparent; scrollbar-width: thin`.

## 6. Tablet (768–1099px)

Two columns: `280px minmax(0,1fr)`. Library moves under the canvas as a full-width strip of
`--surface-1` with lane headings inline; telemetry stays 4-up (values shrink to `--fs-md`).
Run button remains in the left column footer.

## 7. Mobile layout (360–767px)

Single column, `padding: 0 16px`, `gap: 24px`, document scrolls. Order: topbar → brief →
traffic facts → checklist → canvas → telemetry → library → run bar.

- Topbar: sticky `top:0`, 52px, brand + mission no.; stars + budget collapse to one mono line.
- Brief: title `--fs-lg`, prose truncated to 3 lines with a "Read full brief" disclosure.
- Traffic facts and telemetry: 2×2 grids (never 4-up) so 360px never overflows.
- Canvas: lanes stack vertically; node row `flex-wrap:wrap`; node `width:100%` under 480px;
  `min-height:0`. Client node spans full width, 44px.
- Checklist: collapsible; header shows "3/6 CHECKS" + amber caret; rows 44px min.
- Library: accordion per lane, closed by default except EDGE; rows 64px for 44px steppers.
- Run bar: `position:sticky; bottom:0`; full-width button 52px + `padding-bottom:
  max(12px, env(safe-area-inset-bottom))`; `--surface-1` with top hairline; sits above content.
- Hard rule: `overflow-x:hidden` on `html,body`; every flex child `min-width:0`; no fixed widths
  > 320px; text wraps. Verified at 360px with zero horizontal scroll.

## 8. Component states

| Component | Default | Hover | Focus-visible | Selected / active | Disabled / locked |
|---|---|---|---|---|---|
| Mission card | 1px `line-1`, `surface-1`, 16 pad | border `line-2`, bg `surface-2` | amber 2px ring, offset 2 | — | `text-disabled`, "LOCKED" tag, `aria-disabled`, no hover |
| Library tile | row, `surface-1`, 56px | bg `surface-2` | ring | 2px amber left bar + `tint-amber` + count badge | `text-disabled`, "MAX" / "OVER BUDGET" tag, add btn disabled |
| Canvas node | 1px `line-1`, `surface-3`, pad 12, min 120×56 | border `line-2` | ring | 2px amber border, `tint-amber` | removed → 120ms fade then unmount |
| Empty lane slot | 1px dashed `line-2`, 56px | border `amber-dim` | ring | — | shows lane-specific prompt |
| Checklist row | marker `line-2`, value `text-2` | bg `surface-2` | ring | pass: green marker + `tint-pass`; fail: red marker + `tint-fail` | pending: `text-3`, em-dash value |
| Telemetry cell | label `text-3`, value `text-1` | — | — | warn `warn`, over `fail`, idle "—" | `aria-busy` during sim |
| Button primary | amber fill, `amber-ink`, 44h | `amber-dim` | ring | `translateY(1px)` | transparent, `text-disabled`, border `line-1` |
| Button ghost | transparent, 1px `line-1` | bg `surface-2`, border `line-2` | ring | bg `surface-3` | `text-disabled` |

Component detail:
- **Mission card** 240×172: index `MISSION 0N` (`--fs-micro`, `text-3`), title `--fs-md`, tagline
  `--fs-sm text-2`, footer mono `1,500 RPS · $1,600/mo · 4 checks`, stars right. Stars are
  typographic glyphs `★`/`☆` in mono, `aria-label="2 of 3 stars"`, never emoji.
- **Library tile**: name `--fs-sm` + lane tag; second line key stat (`2,000 RPS · $250/mo`,
  `--fs-xs text-3`); right: cost + add/stepper. Stepper buttons 44×44, count tabular.
- **Canvas node**: name + `×N` + remove glyph `×` in a 44×44 target. Capacity bar optional:
  2px flat bar, `line-2` track, `amber` fill, `fail` when over.
- **Checklist row**: 16px square marker (fill = state), label `--fs-sm`, right `value / target`
  mono `--fs-xs` (e.g. `3,180 / 2,500 QPS`), fail adds `MISS` tag.
- **Telemetry strip**: cells `PEAK HANDLED`, `DB LOAD`, `P99`, `SPEND`; value `--fs-lg`, unit
  `--fs-micro text-3`; 2px amber baseline bar under each cell proportional to limit unless idle.
- **Debrief**: scrim `--scrim`, panel max 640px, `--r-2`, border `line-2`. Left 4px verdict bar
  (green/red), verdict `--fs-2xl`, score `--fs-hero` + `/100`, stars, requirement rows (reuse
  checklist, read-only), lesson paragraph, actions row [Run it again] [Next mission] [Missions].
  `Next mission` disabled+`LOCKED` when failed. Focus trapped; first focus = panel heading.

## 9. Motion

| Token | Value |
|---|---|
| `--dur-1` | 120ms |
| `--dur-2` | 200ms |
| `--dur-3` | 320ms |
| `--ease-out` | `cubic-bezier(.2,.8,.2,1)` |
| `--ease-in` | `cubic-bezier(.4,0,1,1)` |

- **Add component**: node fades `opacity 0→1` + `scale .98→1` (`--dur-2`); tile border flashes
  amber → line (`--dur-3`); count updates without layout shift.
- **Remove**: `opacity→0` `--dur-1`, then unmount; neighbours reflow with `--dur-1` transition.
- **Simulation**: 1.2s deterministic run. A 2px amber progress line fills under the canvas
  (`--dur-3` per tick, rAF-scrubbed); telemetry values tick to final; over-limit cells pulse the
  2px baseline twice (300ms), then hold `fail`. No infinite/looping animation.
- **Success**: score counts up 0→score over `--dur-3`; verdict bar draws left→right `--dur-2`.
- **Failure**: verdict appears immediately; requirement misses fade in staggered 40ms. No shake.
- **Reduced motion** (`prefers-reduced-motion: reduce`): all durations 0ms, no transforms, no
  scale, no count-up (final score and metrics render instantly), simulation progress jumps to
  complete, pulses are static colour changes.

## 10. Accessibility

- **Contrast**: see §2 evidence. Fail/pass never colour-only: always paired with `MISS`/`PASS`
  text and a distinct marker shape (filled square vs outlined square).
- **Hit targets**: every interactive element ≥ 44×44 CSS px (mobile steppers 44, run 52).
  Inline text links get `padding: 12px` or a 44px row.
- **Focus order**: skip link → topbar → brief → traffic facts → checklist → canvas (client, then
  EDGE→COMPUTE→DATA, nodes in DOM order) → telemetry (read-only, `tabindex="-1"`) → library
  groups → run. Visible amber ring at every step; no `outline:none` without replacement.
- **Keyboard path**: Tab/Shift+Tab traverse; Enter/Space activate add, stepper, run, card;
  Arrow keys move within a library group or lane row (roving tabindex); Esc closes How-to-play
  and returns focus to its trigger; debrief requires an explicit action (Esc does not dismiss).
- **Live regions**: checklist `<div role="status" aria-live="polite">` announces
  "3 of 6 checks passing" on change; result `<div role="status" aria-live="assertive">`
  announces "Mission failed. Score 62. First miss: DB read load, 3,180 over 2,500." Telemetry is
  `aria-live="off"` (too chatty) — announce one summary line when the run completes.
- **Labels**: icon-only buttons carry `aria-label`; lane sections are `<section aria-label>`;
  decorative glyphs `aria-hidden="true"`. Canvas is a labelled region, not a canvas element.
- **Preferences**: `prefers-reduced-motion` (§9), `prefers-contrast: more` thickens borders to
  2px and drops washes, forced-colors keeps 1px `currentColor` borders.
- **Zoom**: usable at 200% and 320px reflow (mobile rules apply); no content in fixed-height
  clipping boxes.

## 11. Copy deck

All copy is shipped product text — no placeholders. Mono labels are uppercase in CSS.

**Brand / chrome**
- Wordmark: `SYSTEM DESIGN ARENA` · console tag: `SDA // MISSION CONTROL`
- Topbar stats: `{passed}/{total} CHECKS` · `${remaining} LEFT` · stars `aria-label="{n} of 3 stars"`
- Primary action: `RUN SIMULATION` → running `SIMULATING…` → `RUN AGAIN`
- Reset: `Reset progress` → dialog `Reset all progress?` / `Reset` / `Cancel`

**Mission select**
- Title: `Missions` · sub: `Five systems. Five ways to fall over.`
- Cards (`title` / `tagline`):
  1 `URL Shortener` — `Hacker News just found you.`
  2 `Photo Drop` — `Every image is hitting origin.`
  3 `Flash Sale` — `8× traffic. One shot at checkout.`
  4 `Realtime Chat` — `20,000 people typing at once.`
  5 `Global Search` — `200 million docs. No stale index.`
- Card meta: `{peakRps} RPS peak · ${budget}/mo · {n} checks`
- Locked: `Clear {previous title} to unlock`
- Footer: `How to play` · `Progress saved on this device`

**First run / How to play** (3 steps)
1 `Read the brief. Know the traffic, the budget, the checks.`
2 `Buy components. Every purchase moves the telemetry.`
3 `Run it. The debrief names what broke and why.`
- Dismiss: `Got it` · reopen: `How to play`

**Empty / idle states**
- No components: `Nothing built yet. Add a component to preview the metrics.`
- Empty lane: `{LANE} is empty — add a {lane} component.`
- Library exhausted: `Every component is deployed.`
- Telemetry idle: value `—`, caption `AWAITING LAUNCH`
- No progress: `No missions cleared yet.`

**Checklist / telemetry**
- Header: `REQUIREMENTS` · summary `{passed}/{total} PASSING`
- Row fail tag `MISS` · pass tag `PASS` · pending tag `—`
- Telemetry labels: `PEAK HANDLED` · `DB LOAD` · `P99` · `SPEND`
- Over-limit caption: `{value} over {target}`

**Debrief**
- Passed: `MISSION PASSED` / `The system held. Here is why.`
- Failed: `MISSION FAILED` / `The system broke. Here is where.`
- Score label: `SCORE` · `{score} / 100` · stars line `{n} of 3 stars`
- Section heads: `REQUIREMENTS` · `WHAT THIS TAUGHT YOU`
- Buttons: `Run it again` · `Next mission` · `Back to missions`
- Next locked: `Next mission` + `LOCKED`
- Miss line pattern: `{label}: {value} {unit} — target {target} {unit}`
- Example lesson (M1): `A cache absorbs the read-heavy traffic a link shortener lives on. Without
  it, the primary takes every redirect and p99 climbs past the target.`
