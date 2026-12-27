# Websites

Shikanime Studio web properties (public sites + apps), managed as a pnpm
workspace monorepo.

**Language:** TypeScript

## Structure

- `apps/*` — One deployable app per folder. A change to an app also updates its
  README and its pages in `apps/docs/docs/products/<app>`:
  - `accounts` — Sign-in of every app (`https://accounts.shikanime.studio`)
  - `docs` — Documentation (`https://docs.shikanime.studio`)
  - `www` — Public-facing studio site (`https://shikanime.studio`)
  - `links` — Link hub / landing page (`https://links.shikanime.studio`)
  - `fade` — Photo editor using WebGPU (`https://fade.shikanime.studio`)
  - `reiya` — Merch/community site (`https://reiya.shikanime.studio`)
  - `hikari` — Cosplay photoshoot commission planner
    (`https://hikari.shikanime.studio`), being replaced by `sorties`
  - `sorties` — Photoshoots and days out, planned on one link; shares
    `hikari`'s database and bucket (not live yet)
  - `transfert` — Sends files with a link that expires
    (`https://transfert.shikanime.studio`)
- `packages/*` — What apps share. Set up a new app from `packages/config`
  (build, lint, types, tests) and `packages/app` (sign-in, calls to the
  server, addresses, page root), and change it there, not in one app
- Each app has its own `wrangler.jsonc` and deploys to Cloudflare via Wrangler

## Commit Style

- Plain-text capitalized title, no conventional-commit prefix
- Body with labels: `Design:`, `Related:`, `Closes #`
- Keep Markdown lines wrapped at 80 columns and run `nix fmt` before shipping
- Bot PRs: the reviewer takes the lead — the bot author never acts on
  review comments, so apply the verdict at review time (merge clean PRs,
  fix or close broken ones) instead of commenting and waiting.

## Protect `main`

- Require 1 approving review
- Require linear history (no merge commits)
- Require signed commits
- Squash+rebase merge only

_Never delete `pnpm-lock.yaml` — use `--no-frozen-lockfile` if needed_

## Environment

This repository ships a `.envrc` for direnv. Run `direnv allow` once after
cloning; direnv then loads the Nix flake dev shell automatically on every
directory change (`.envrc` runs
`use flake . --accept-flake-config --no-pure-eval`). Without direnv, enter
the same shell manually with `nix develop`.
