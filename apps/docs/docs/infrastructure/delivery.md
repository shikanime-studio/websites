---
position: 4
---

# Delivery

A merge to `main` is the deployment. Machines and clusters **pull**: they look
at Git and change themselves, so nothing outside needs a key to them.

```mermaid
flowchart LR
  PR[Pull request] -->|checks, review| M[main]
  M -->|websites| WB[Workers Builds] --> CF[Cloudflare]
  M -->|websites| GD[GitHub Actions] --> CF
  M -->|manifests| FX[Flux] --> CL[Clusters]
  M -->|machines| CO[comin] --> HO[Machines]
  M -->|tailnet| GA[GitHub Actions] --> TS[Tailscale]
```

| Repository   | Who applies it                    | How often it looks      |
| ------------ | --------------------------------- | ----------------------- |
| `websites`   | Workers Builds, or a GitHub Action | at each merge          |
| `manifests`  | Flux, in each cluster             | every minute            |
| `machines`   | comin, on each machine            | every ten minutes       |
| `tailnet`    | a GitHub Action                   | at each merge           |

Which of the two deploys a web app is in
[Hosting on Cloudflare](../products/cloudflare.md#how-a-merge-goes-live).

## When a change doesn't arrive

- **A machine was off:** it catches up when it comes back.
- **A machine's build fails:** it stays on its last good version, and an alert
  says so. comin doesn't try the same commit again, so a new commit is needed.
- **A change was made by hand on a cluster:** Flux undoes it. Make it in Git.
- **The change is wrong:** [roll it back](./guides/roll-back.md).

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
with Alchemy, and applied by hand. See [Change cloud
resources](./guides/change-cloud-resources.md).
