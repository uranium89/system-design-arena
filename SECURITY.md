# Security Policy

## Supported versions

The current 1.x line is supported. The live game is deployed from `main` at
https://system-design-arena-six.vercel.app.

## Reporting a vulnerability

Do not open a public issue for a vulnerability. Use the GitHub Security tab and open a private
advisory:

https://github.com/uranium89/system-design-arena/security/advisories/new

Include:

- the affected page or file,
- steps to reproduce,
- the impact you believe it has,
- any suggested fix.

You will get an acknowledgement as soon as practical. This is a small, static project, so response
times are best effort.

## Scope

The game is a static client-side app. It has no backend, no accounts, and no secrets in the
repository. Reports about localStorage handling, cross-site scripting through user content, unsafe
links, or dependency supply-chain issues are in scope. Reports about the game scoring numbers are
product issues, not security issues. Use the normal bug template for those.

## Disclosure

Please give the maintainer a reasonable window to fix the issue before publishing details.
