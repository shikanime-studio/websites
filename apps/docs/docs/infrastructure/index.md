---
sidebar_position: 1
sidebar_label: Overview
---

# Infrastructure

The infrastructure is what the studio runs itself: machines, a private network,
clusters, and the services on them. It belongs to Shikanime Labs. The web apps
aren't here, since they [run on Cloudflare](../products/cloudflare.md).

## Layers

Each layer is described in one repository, and only relies on the one below it.

```mermaid
flowchart TB
  S["Services: forge, messages, photos, AI, agents"]
  K["Clusters"]
  N["Network: Tailscale"]
  M["Machines: mini PCs, Raspberry Pis, workstations"]
  S --> K --> M
  S -.->|reached through| N
  N --- M
```

| Layer                            | Described in |
| -------------------------------- | ------------ |
| [Machines](./machines.md)        | `machines`   |
| [Network](./network.md)          | `tailnet`    |
| [Clusters](./clusters.md)        | `manifests`  |
| [Services](../services/index.md) | `manifests`  |

## Across the layers

- [Delivery](./delivery.md): how a merge becomes something that runs
- [Identity and secrets](./identity-secrets.md): who may do what
- [Storage and backups](./storage.md): where data is, and how to get it back
- [Observability](./observability.md): metrics, logs and alerts
- [Cloud](./cloud.md): what's rented, and from whom
- [Continuity and recovery](./continuity.md): what happens when something breaks

## Common tasks

- [Add a service](./guides/add-a-service.md)
- [Add a machine](./guides/add-a-machine.md)
- [Change a secret](./guides/change-a-secret.md)
- [Roll back a change](./guides/roll-back.md)
- [Restore data](./guides/restore-data.md)
- [Recover from an outage](./guides/recover-from-an-outage.md)
