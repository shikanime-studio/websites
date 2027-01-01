---
position: 7
---

# Checks

GitHub Actions checks every change, builds it, and makes the releases. It
doesn't deploy: clusters, machines and Cloudflare [take the change
themselves](../infrastructure/delivery.md). Some workflows help: one applies the
network rules of `tailnet`, and one tells Cloudflare every two hours that
`websites` has something new.

```mermaid
flowchart TB
  PR[Pull request] --> A[Integration: quick checks]
  A --> Q[Merge queue]
  Q --> B[Integration: checks, packages, images]
  B -->|commit lands| M[main]
  M --> C[Release: already built?]
  C -->|yes| E[nothing left to do]
  C -->|no| F[build again]
  T[Tag] --> R[Release: build, then publish]
```

## The workflows

They are in `.github/workflows`, with the same names in every repository. The
first two start by themselves. The others are parts that both use, so a pull
request and a release build in the same way.

| File                             | Does                                                               |
| -------------------------------- | ------------------------------------------------------------------ |
| `integration.yaml`               | checks a pull request, and the merge queue                         |
| `release.yaml`                   | runs on `main`, on `release-*` branches and on tags                |
| `nix.yaml`                       | format, checks and packages, which every repository has            |
| `skaffold.yaml`                  | builds images, or puts the files of a cluster together             |
| `javascript.yaml`, `unit.yaml`, `browser.yaml` | what a JavaScript repository needs                   |
| `companion.yaml`                 | tests the companion on Mac, Windows and Linux, and builds the app, when it changes. Started by hand on `main`, it drafts a release |
| `live.yaml`                      | moves `release-unstable` in a quiet time, or when you start it, so that the web apps go live |
| `kubeconform.yaml`               | asks whether Kubernetes accepts the files. It starts by itself too |

## What runs when

This is how it goes in `machines` and `manifests`:

| Job          | Draft | Pull request | Merge queue | `main`                          | Tag |
| ------------ | ----- | ------------ | ----------- | ------------------------------- | --- |
| Checks       | no    | yes          | yes         | only if the queue didn't do it  | yes |
| Packages     | no    | no           | yes         | only if the queue didn't do it  | yes |
| Skaffold     | no    | no           | yes         | only if the queue didn't do it  | yes |
| Release      | no    | no           | no          | no                              | yes |

Skaffold is only in `machines` and `manifests`. Elsewhere it differs a little:

- **`manifests`** also validates its files on every pull request, drafts
  included, and again in the queue.
- **`actions`, `dashboards`, `skills` and `wharf`** build on a tag only if the
  queue didn't do it.
- **`devlib` and `dotfiles`** build their packages on pull requests too.
- **`hakurei`** runs everything on the pull request too.
- **`websites`** also does, except for the browser tests. They run in the queue,
  or on `main` when the queue is off. To have them earlier, start `browser.yaml`
  by hand on your branch. A new push stops the run before it, and an app whose
  browser tests passed before with the same sources isn't tested again.

> **Note:** A green pull request in `machines` means that every NixOS machine
> can be worked out, not that it builds. The merge queue builds them, with the
> images, and starts some as virtual machines. No check builds the Macs.

## Inside the Nix workflow

Each repository says in its `flake.nix` what there is to check and to build. The
workflow asks it, and makes a job for each answer, so a new package or check
needs no change here.

```mermaid
flowchart TB
  S[Setup Checks Jobs] --> C[Checks: one for each system]
  C --> P[Setup Packages Jobs]
  P --> K[Packages: one for each package]
  K --> I[Integration]
```

1. **Setup Checks Jobs** lists the systems that the flake has checks for.
2. **Checks** runs `nix flake check` for each, on a machine of that kind: Intel
   and AMD on `ubuntu-latest`, Arm on `ubuntu-24.04-arm`. This includes the
   format and the Git hooks, so what they refuse on your computer fails here.
3. **Setup Packages Jobs** lists the packages, once the checks passed.
4. **Packages** builds each in a job of its own. One that fails doesn't stop the
   others. An image of a disk is kept as a file of the run.
5. **Integration** runs last, only in the merge queue. It's green when every
   part before it is, so the rule of `main` has one name to ask for, however many
   packages there are.

## What a merge needs

| Repository            | Required checks                                                        |
| --------------------- | ---------------------------------------------------------------------- |
| `devlib`, `dotfiles`, `machines`, `skills` | `Checks` on both systems, and `Integration` |
| `manifests`           | `Validate`, and `Integration`                                          |
| `websites`            | `Build`, `Build (Workspace)`, `Result` of the browser tests, and `Integration` |
| `hakurei`             | `Checks` on both systems, and `Integration`                            |

A check that isn't in the list can fail without holding the merge back. Read all
of them.

`Integration` is skipped on a pull request, which counts as passed. In the queue
it has to run. The queue takes up to five pull requests at a time, and leaves
out one that fails.

## Nothing is built twice

- **The queue's commit is the one that lands.** So on `main`, the job
  **Status** asks whether `Integration` already passed on that commit. If it did,
  nothing is built again. If it didn't, or the question fails, everything is.
  This also covers a merge that went around the queue.
- **What was built is kept** in a public Nix cache,
  [`shikanime-studio`](https://shikanime-studio.cachix.org) at Cachix. Pull requests
  and your own computer read from it. Only the queue, `main` and tags write to
  it. A failed upload doesn't fail the job, so look at its log when something is
  missing.

## What a job may use

The code of a pull request isn't trusted yet, so its jobs get no secrets.
GitHub's environments decide this, not the workflow:

| Environment | Used by                                            | Has secrets |
| ----------- | -------------------------------------------------- | ----------- |
| `untrusted` | pull requests                                      | no          |
| `trusted`   | the merge queue, `main`, `release-*` and tags      | yes         |

The secrets are a token that writes to the Nix cache, and the key of a GitHub
App that reads repositories and publishes releases. A job can read only, unless
it says that it needs more. Its workflows name each action by commit, not by a
tag that could move.

## Images

`machines` builds the studio's own images with Nix, and
[wharf](https://github.com/shikanime-labs/wharf) makes them for Intel, AMD and
Arm. Skaffold pushes them to GitHub's registry while the pull request is in the
merge queue, so they are there when it lands. An image runs nowhere until
`manifests` names it.

## From a tag to a release

1. Someone pushes a tag such as `v1.2.3` on a green `main`. Other names are
   refused in many repositories.
2. **Release** builds that commit only if the queue didn't do it. `machines`
   always builds it, for the file that its release carries.
3. It makes a draft on GitHub, adds the files that the build left, and publishes
   it. Until then nobody sees it.

The release lists the pull requests merged since the tag before it. That list is
the changelog: no repository keeps a `CHANGELOG.md`.

An older version gets a fix only when someone can't move to the newest one. Then
a branch such as `release-1.2` is made from its tag, and the fix is copied from
`main`.

Releases of the same tag or branch run one after another. To run one again,
start `release.yaml` by hand and choose the tag under **Use workflow from**.

## The branch that passed

When everything on `main` is green, a last job of `release.yaml`, **Promote**,
moves the branch `release-unstable` up to that commit. It only ever goes forward.

In `websites`, it moves at most every two hours, because Cloudflare builds the
web apps from it: see
[Hosting on Cloudflare](../products/cloudflare.md#how-a-merge-goes-live).

## Shared actions

The steps come from [`actions`](https://github.com/shikanime-labs/actions), so
that a fix is made once:

| Action                                  | Does                                                    |
| --------------------------------------- | ------------------------------------------------------- |
| `nix/setup`, `direnv`, `checkout`       | prepare a job                                           |
| `nix/setup-checks-jobs`, `nix/setup-packages-jobs` | list the jobs that a flake needs             |
| `nix/setup-tests-jobs`, `nix/test`      | list the tests that haven't passed yet, and run one     |
| `nix/integration`, `pnpm/integration`   | build a package of a Nix or pnpm repository             |
| `skaffold`, `flux`                      | build images and publish files for a cluster            |
| `status`                                | tells whether checks already passed on a commit         |
| `promote`                               | moves a branch up to a commit that passed               |
| `land`, `rebase`, `backport`, `close`   | what one does with a pull request                       |
| `release`                               | makes a release on GitHub                               |

[Composite actions](https://github.com/shikanime-labs/actions/blob/main/docs/composite-actions.md)
has their options. A change there reaches a repository when Renovate, or you,
raise the version in its workflows.

## Learn more

- [Fix a failed check](./fix-a-failed-check.md)
- [Development lifecycle](./lifecycle.md): what comes before and after
- [Delivery](../infrastructure/delivery.md): how `main` reaches what runs
