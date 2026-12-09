# SDA-007 — Production deployment

Status: live · Owner: DevOps · Date: 2026-12-09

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
| Deployment ID | `dpl_EEnErXUJFXZ3kgFzQ1yRzwWuRMzT` |
| Environment | Production |
| Region | `iad1` |
| Created | 2026-12-09 11:07:29 (+07) |
| Status | Ready |
| Build time | 2s |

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
- Browser: mission select shows five cards; mission 1 with `lb, app×2, cache, sql` reaches
  `4/4 PASSING`, `MISSION PASSED`, `80/80 CHECKS · 20/20 SPEND`, 3 of 3 stars.
- All assets load from the deployment origin; no external scripts or fonts.

## Rollback

This is the project's first production deployment, so there is no earlier deployment to promote.
To roll back a future bad release:

```bash
vercel rollback <dpl_id>            # if a previous production deployment exists
# or redeploy the previous commit:
git revert <bad_commit> && git push origin main
vercel deploy --prod --yes
```

## CLI traps recorded

1. `vercel deploy --dry` fails before the project is linked; dry-run is not usable for a first
   deploy.
2. `vercel link` cannot create a project. Use `vercel deploy --project <name> --create-if-missing`.
3. The global `<project>.vercel.app` alias can belong to another account. Always read back
   `vercel alias ls` and verify the served page title before reporting a production URL.
4. Git connection is a separate step: `vercel git connect --project <name> --yes`. It is now
   connected to `uranium89/system-design-arena` with production branch `main`.
