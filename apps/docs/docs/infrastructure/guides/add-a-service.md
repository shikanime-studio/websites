---
sidebar_position: 2
---

# Add a service

A service is a folder of
[`manifests`](https://github.com/shikanime-labs/manifests), and a line that
tells a cluster to run it. These steps add one to `nishir`.

## Before you begin

- [Set up your computer](../../contributing/get-started.md), and clone
  `manifests`.
- Read [how the files are laid out](../clusters.md#how-the-files-are-laid-out),
  and the repository's
  [AGENTS.md](https://github.com/shikanime-labs/manifests/blob/main/AGENTS.md),
  which has the rules that reviewers check.
- Choose a [class of volume](../storage.md#volumes), if it keeps data.

## Add it

1. Create `apps/<app>/base/` with the workload, its Service, its route and a
   `vpa.yaml`.
2. Put sign-in, the database and monitoring in `apps/<app>/components/`.
3. Add `apps/<app>/overlays/nishir/`, with its certificate, its gateway and its
   [encrypted secrets](./change-a-secret.md).
4. Add `apps/<app>/overlays/nishir-tailnet/`, for the private network.
5. In `clusters/nishir/overlays/tailnet/`, add a Flux `Kustomization` for it,
   with what it must wait for.
6. Add its address to the [probes](../observability.md), in `apps/blackbox`.

## Check it

1. See that each overlay can be put together:

   ```sh
   kustomize build apps/<app>/overlays/nishir-tailnet
   ```

2. Open a pull request, and merge it. Flux applies it within a few minutes.

3. Open the service's address from a device on the private network.

## What's next

- [Add a model](../../services/guides/add-a-model.md)
- [Alerts](../observability.md#alerts)
