---
sidebar_position: 4
---

# Delivery

A merge to `main` is the deployment. Machines and clusters **pull**: they look
at Git and change themselves, so nothing outside needs a key to them.

```mermaid
flowchart LR
  PR[Pull request] -->|checks, review| M[main]
  M -->|websites| WB[Workers Builds] --> CF[Cloudflare]
  M -->|manifests| FX[Flux] --> CL[Clusters]
  M -->|machines| CO[comin] --> HO[Machines]
  M -->|tailnet| GA[GitHub Actions] --> TS[Tailscale]
```

| Repository   | Who applies it                    | How often it looks      |
| ------------ | --------------------------------- | ----------------------- |
| `websites`   | Cloudflare Workers Builds         | at each merge           |
| `manifests`  | Flux, in each cluster             | every minute            |
| `machines`   | comin, on each machine            | every ten minutes       |
| `tailnet`    | a GitHub Action                   | at each merge           |

Two of the [web apps](../products/cloudflare) are still deployed by hand.

## When something goes wrong

- **A machine that was off** catches up when it comes back.
- **A change made by hand on a cluster** is undone by Flux.
- **A machine whose build fails** stays on its last good version. comin does not
  try the same commit again: a new commit is needed. An alert says so.
- **To go back**, revert the commit.

## Container images

Most services use the image that their authors publish, pinned by its digest.
The studio's own images are built from Nix with
[wharf](https://github.com/shikanime-labs/wharf) and published on GitHub's
registry. The agents' image is one of them: it comes from `machines`.

## Updates

Renovate opens pull requests for new versions of images, packages and Nix
inputs. They go through the same checks as any other change.

## Cloud resources

Buckets, web databases, repository rules and Google Cloud projects are described
with Alchemy and applied by hand: see [Cloud](./cloud).
