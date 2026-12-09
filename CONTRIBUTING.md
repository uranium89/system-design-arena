# Contributing to System Design Arena

System Design Arena is a static browser game. There is no build step, no server, and no runtime
dependency. Contributions are welcome under the MIT license.

## Before you start

- Open an issue for bugs, mission balance problems, or a new mission. The repository uses the
  story and bug templates.
- Keep one concern per issue and one issue per pull request.
- For a security problem, follow [SECURITY.md](SECURITY.md) instead of opening a public issue.
- By participating, you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).

## Run the game

```bash
python3 -m http.server 4173
# open http://localhost:4173
```

## Run the checks

```bash
node --test tests/
node --check js/data.js
node --check js/engine.js
node --check js/app.js
```

The engine tests must pass. Test behavior through the public `evaluate` and `suggestFix` functions,
not private helpers.

## What to contribute

### Mission or balance change

- Mission numbers live in `js/data.js` and the rules live in `docs/BRIEF.md`.
- A mission needs a reference build that passes at 100/100 with 3 stars and a naive build that
  fails at least one check.
- Add or update a test fixture for both builds.
- Keep the copy specific. Name the metric, the limit, and why it matters.

### Engine change

- `js/engine.js` must stay pure. No DOM, storage, network, randomness, or clock.
- Keep the `evaluate` and `suggestFix` return shapes stable unless the change is intentional and
  documented.
- Add a test for every new rule and for the boundary where it changes behavior.

### UI change

- Use plain HTML, CSS, and ES2020. Do not add a framework or a build step without an approved
  architecture decision.
- Keep local fonts and assets. Do not add external scripts or trackers.
- Check 360px, 768px, and 1280px with no horizontal overflow.
- Keep interactive targets at least 44x44, focus visible, and `prefers-reduced-motion` respected.
- Include a screenshot and the browser path you tested in the pull request.

### Documentation

- Use short sentences and concrete examples.
- Do not invent metrics. If a number comes from the engine, say which build and mission produced it.
- Keep the README, docs index, and changelog current.

## Pull requests

1. Branch from `main`: `story/<issue-id>-<slug>` or `docs/<slug>`.
2. Make the change. Keep it small.
3. Run the checks above and put the command output in the PR.
4. Open the PR against `main` with `Closes #<issue>`.
5. Address review findings. A maintainer merges with a squash merge.

Do not commit secrets, generated credentials, or `.vercel/`. Do not push directly to `main`.

## License

By contributing, you agree that your contribution is licensed under the MIT license in
[LICENSE](LICENSE).
