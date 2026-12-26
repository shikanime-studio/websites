---
sidebar_position: 9
---

# Cloud

What the studio rents, and what for:

| From         | What                                                                         |
| ------------ | ---------------------------------------------------------------------------- |
| Cloudflare   | the web apps, their databases and files, the names under `shikanime.studio`  |
| Hetzner      | the machines of the cluster `shana`, the buckets for backups                 |
| Tailscale    | the private network                                                          |
| GitHub       | code, checks, container images                                               |
| Google Cloud | two projects, and sign-in with Google                                        |
| Cachix       | what Nix has already built, so that machines and checks don't build it again |
| AI providers | the models that don't run at home: [Inference](../services/inference)        |

## Described as code

[Alchemy](https://alchemy.run) describes cloud resources in TypeScript. Three
repositories have an `alchemy.run.ts`:

| Repository  | Creates                                                             |
| ----------- | ------------------------------------------------------------------- |
| `websites`  | the D1 databases of the web apps                                    |
| `manifests` | the buckets for backups                                             |
| `machines`  | rules and secrets of GitHub repositories, the Google Cloud projects |

They are applied by hand:

```sh
pnpm install
pnpm alchemy plan --stage prod     # shows what would change
pnpm alchemy deploy --stage prod
```

The commands need the keys of the providers, from the environment. The state is
kept at Cloudflare.

The rest has another owner: each web app creates its own name when it is
deployed, external-dns creates those of the clusters, and Cluster API creates
the machines of `shana`.
