---
position: 9
---

# Cloud

The studio rents what it can't, or shouldn't, run itself.

| From         | What                                                                         |
| ------------ | ---------------------------------------------------------------------------- |
| Cloudflare   | the web apps, their databases and files, the names under `shikanime.studio`  |
| Hetzner      | the machines of the cluster `shana`, the buckets for backups                 |
| Tailscale    | the private network                                                          |
| GitHub       | code, checks, container images                                               |
| Google Cloud | two projects, and sign-in with Google                                        |
| Cachix       | what Nix has already built, so that machines and checks don't build it again |
| AI providers | the models that don't run at home: [Inference](../services/inference.md)     |

## Who creates what

[Alchemy](https://alchemy.run) describes cloud resources in TypeScript, in the
`alchemy.run.ts` of the repository that owns them. The rest has another owner.

| Resource                                          | Created by                                     |
| ------------------------------------------------- | ---------------------------------------------- |
| the D1 databases of the web apps                  | Alchemy, in `websites`                         |
| the rate limiting rule of `shikanime.studio`      | Alchemy, in `websites`                         |
| the buckets for backups                           | Alchemy, in `manifests`                        |
| rules and secrets of GitHub repositories, the Google Cloud projects | Alchemy, in `machines`       |
| the builds that deploy the web apps               | Alchemy, in `websites`                         |
| who credit in Accounts is open to                 | Alchemy, in `websites`                         |
| the name of any other web app                     | the app, when it's deployed                    |
| the names of the services                         | external-dns                                   |
| the machines of `shana`                           | Cluster API                                    |

## What's next

- [Change cloud resources](./guides/change-cloud-resources.md)
