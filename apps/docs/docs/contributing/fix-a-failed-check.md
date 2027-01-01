---
position: 8
---

# Fix a failed check

Find out why a [check](./ci.md) is red, and repair it where it's quick: on your
own computer. The shell of the repository has the same tools as GitHub.

## Find the cause

1. Open the job that failed, and read its log before you run it again.

2. Run the same command yourself:

   | When this fails          | Run                                                                    |
   | ------------------------ | ---------------------------------------------------------------------- |
   | **Checks**               | `nix flake check --accept-flake-config --no-pure-eval`                 |
   | **Packages**             | `nix build --accept-flake-config --no-pure-eval .#<package>`, with the name in brackets |
   | **Build & Render**       | `skaffold build`, or `skaffold render -p <profile>` in `manifests`     |
   | **Validate**             | `kustomize build <folder> \| kubeconform -strict -ignore-missing-schemas`                                        |

3. Repair it, and push. The checks start again by themselves.

## Know the usual ones

| When this fails  | Know that                                                                 |
| ---------------- | ------------------------------------------------------------------------- |
| Formatting       | `nix fmt` repairs it. Run it before you push                              |
| A unit test of `websites` | `nix build -L .#checks.x86_64-linux.unit-tests` runs all of them as GitHub does, and `pnpm test` those of one folder. Property-based tests try other values each time, so one can fail on a change that didn't cause it. The log has the seed and the values that failed |
| A browser test of `websites` | Each app is a check of the flake, such as `browser-tests-sorties`, on a machine of its own. They run in the merge queue, and on a pull request only with the label `risk:high`. One that passed with the same sources isn't run again. Of Fade, they run only the main stories, listed in `playwright.short.config.ts`. All of its tests run every night on `main`, and when you start `browser.yaml` by hand. Each leaves a report on its run. A test that passes only the second time is listed as flaky, and is still to be fixed |

## When it fails only in the merge queue

The queue builds more than the pull request does, and on top of a newer `main`.
It takes the pull request out, and says so on it.

1. Open the run of the queue, from the message on the pull request.
2. Bring your branch up to date with `main`, and build the package that failed.
3. Push, wait for the checks, and add it to the queue again.

## When nothing starts

- **It's a draft.** Mark it as ready.
- **It doesn't go to `main`.** Only pull requests to `main`, or in a stack made
  with ghstack, are checked.
- **It isn't added to the queue** although all is green. Turn auto-merge off and
  on again.

## What's next

- [Make a change](./index.md)
- [Development lifecycle](./lifecycle.md)
