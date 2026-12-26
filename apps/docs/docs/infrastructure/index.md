---
sidebar_position: 1
sidebar_label: Overview
---

# Infrastructure

The infrastructure has four layers. Each is described in one repository, and
each only relies on the one below it.

```mermaid
flowchart TB
  S["Services: forge, messages, photos, AI, agents"]
  K["Clusters: nishir, kishar, shana"]
  N["Network: Tailscale"]
  M["Machines: mini PCs, Raspberry Pis, workstations"]
  S --> K --> M
  S -.reached through.-> N
  N --- M
```

| Layer    | Described in | Page                                       |
| -------- | ------------ | ------------------------------------------ |
| Machines | `machines`   | [Machines](./machines)                     |
| Network  | `tailnet`    | [Network](./network)                       |
| Clusters | `manifests`  | [Clusters](./clusters)                     |
| Services | `manifests`  | [Services](../services/)                   |

What goes across the layers:

- [Delivery](./delivery): how a merge becomes something that runs
- [Identity and secrets](./identity-secrets)
- [Storage and backups](./storage)
- [Observability](./observability): metrics, logs and alerts
- [Cloud](./cloud): what is rented, and from whom

**The web apps are not here.** They run on Cloudflare: see
[Where the apps run](../products/cloudflare).
