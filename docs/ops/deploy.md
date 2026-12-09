# SDA-007 / SDA-016 — Production deployment

Status: live · **v1.1.0** · Owner: DevOps · Date: 2026-12-09

## Project

| Field | Value |
|---|---|
| Vercel project | `system-design-arena` (`prj_xkyUfQ5GTHGE0DXDwtZI28PfsIpt`) |
| Scope | `uraniums-projects-fcbd27f7` |
| Git repository | `uranium89/system-design-arena` (GitHub, connected) |
| Production branch | `main` |
| Framework | Other / static, no build step |
| Output | repository root (`index.html`) |

## Production URL

**https://system-design-arena-six.vercel.app**

Scope alias: https://system-design-arena-uraniums-projects-fcbd27f7.vercel.app

The bare `system-design-arena.vercel.app` name is owned by an unrelated project and serves a
different product ("DesignArena"). Do not use it. The deployment-specific URL
`system-design-arena-eluwrez95-uraniums-projects-fcbd27f7.vercel.app` is SSO-protected and
redirects to Vercel login; use the two public aliases above.

## Deployment

| Field | Value |
|---|---|
| Deployment ID | `dpl_BEH3PAHAZrWgYyhXuGNGwo8RtSVj` |
| Environment | Production |
| Region | `iad1` |
| Created | 2026-12-09 14:35:13 (+07) |
| Status | Ready |
| Build time | 3s |

Command (run from the repository root):

```bash
vercel deploy --project system-design-arena --create-if-missing --prod --yes
```

`--create-if-missing` is required on the first deploy: `vercel link` has no create flag and
`vercel deploy --yes` while unlinked would name the project after the directory. Once the project
exists, `vercel deploy --prod --yes` is enough.

## Smoke test

```bash
curl -s -o /dev/null -w '%{http_code} %{content_type}\n' https://system-design-arena-six.vercel.app
curl -s -o /dev/null -w '%{http_code} %{content_type}\n' https://system-design-arena-six.vercel.app/assets/favicon.svg
```

Results:

- `/` → `200 text/html; charset=utf-8`
- `/assets/favicon.svg` → `200 image/svg+xml`
- Browser (v1.1.0): mission select shows ten cards and `Ten systems. Ten ways to fall over.`
- Mission 1 without cache → `3/4 PASSING`; the debrief shows `THE CHEAPEST FIX`, `+ Read Cache ×1`,
  `DB read 2,850 → 712.5 QPS`; **Apply fix & rerun** reaches `MISSION PASSED`, 100/100, 3 stars.
- A hidden tab now renders the final score immediately (`SDA-019`), not 0.
- All assets load from the deployment origin; no external scripts or fonts.

## Rollback

The previous production deployment is `dpl_EEnErXUJFXZ3kgFzQ1yRzwWuRMzT` (v1.0.0). To roll back:

```bash
vercel rollback dpl_EEnErXUJFXZ3kgFzQ1yRzwWuRMzT
# or redeploy a previous commit:
git revert <bad_commit> && git push origin main
vercel deploy --prod --yes
```

## CLI traps recorded

1. `vercel deploy --dry` fails before the project is linked; dry-run is not usable for a first
   deploy.
2. `vercel link` cannot create a project. Use `vercel deploy --project <name> --create-if-missing`.
3. The global `<project>.vercel.app` alias can belong to another account. Always read back
   `vercel alias ls` and verify the served page title before reporting a production URL.
4. Git connection is a separate step: `vercel git connect --project <name> --yes`. It is connected
   to `uranium89/system-design-arena` with production branch `main`; merges to `main` now create a
   production deployment automatically (no manual `vercel deploy` needed for routine releases).
5. A hidden/background tab pauses rAF; the score count-up now writes the final score immediately
   when `document.hidden` (`SDA-019`).
