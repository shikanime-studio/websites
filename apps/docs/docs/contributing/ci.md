---
sidebar_position: 2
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

- **Drafts are not checked.** Mark the pull request as ready to start the
  checks.
- **Fade is tried in browsers.** `browser.yaml` runs its Playwright tests in six
  parts, and each leaves a report on its run. A test that passes only the second
  time is listed as flaky, and is still to be fixed.
- **Unit tests run for every app and package.** `unit.yaml` does what `pnpm test`
  does. Property-based tests try other values each time, so one can fail on a
  change that did not cause it: the log has the seed and the values that failed.
- **Formatting is a check.** Run `nix fmt` before you push.
- **A failed check** is read before it is run again. Run the same command on
  your own computer: the shell of the repository has the same tools.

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
