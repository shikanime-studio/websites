---
sidebar_position: 6
---

# Checks

Every pull request is checked by GitHub Actions. The repositories share the same
building blocks, from [`actions`](https://github.com/shikanime-labs/actions).

```mermaid
flowchart LR
  PR[Pull request] --> I[integration.yaml]
  I --> L[Checks of the language]
  I --> N[Nix: format, checks, packages]
  N <-->|already built| C[Cachix]
  PR --> W[Cloudflare: builds each web app]
```

| Repository  | What is checked besides Nix                                                 |
| ----------- | --------------------------------------------------------------------------- |
| `websites`  | types, lint, unit tests and build of all apps, and Fade in browsers; Cloudflare builds them too |
| `manifests` | that every cluster can be put together, and that Kubernetes accepts the files |
| `tailnet`   | the tests of the network rules                                              |
| `machines`  | that machines and images build                                              |

Drafts aren't checked. Mark a pull request as ready to start its checks.

## Fix a failed check

1. Read the log before you run the check again.
2. Run the same command on your own computer. The shell of the repository has
   the same tools.

| When this fails  | Know that                                                                 |
| ---------------- | ------------------------------------------------------------------------- |
| Formatting       | `nix fmt` repairs it. Run it before you push                              |
| A unit test      | `nix build -L .#tests.unit` runs all of them as GitHub does, and `pnpm test` those of one folder. Property-based tests try other values each time, so one can fail on a change that didn't cause it. The log has the seed and the values that failed |
| Fade in browsers | A pull request that changes Fade, or a package in it, runs only the main stories, listed in `playwright.short.config.ts`. All tests run every night on `main`, and when you start `browser.yaml` by hand. `nix build -L .#tests.browser.fade-short` runs what a pull request does. Each part leaves a report on its run. A test that passes only the second time is listed as flaky, and is still to be fixed |

## Shared actions

| Action                                  | Does                                                |
| --------------------------------------- | --------------------------------------------------- |
| `nix/setup`, `direnv`, `checkout`       | prepare a job                                       |
| `nix/integration`, `pnpm/integration`   | the checks of a Nix or pnpm repository              |
| `skaffold`, `flux`                      | build images and publish files for a cluster        |
| `land`, `rebase`, `backport`, `close`   | what one does with a pull request                   |
| `release`                               | makes a release on GitHub                           |

Use them by version, such as `shikanime-labs/actions/nix/setup@v10`.

## Updates

Renovate opens a pull request for each new version of what a repository uses. It
passes the same checks and is merged like the others.
