---
position: 3
---

# Clusters

The clusters run Kubernetes, and Flux fills them from
[`manifests`](https://github.com/shikanime-labs/manifests).

| Cluster  | Where                        | What it's for                                        |
| -------- | ---------------------------- | ---------------------------------------------------- |
| `nishir` | the mini PCs at home         | everything: all the [services](../services/index.md) |
| `kishar` | the Raspberry Pis at home    | only its foundation so far: scaling, certificates    |
| `shana`  | virtual machines at Hetzner  | only the platform. It's stopped for now              |
| `anshar` | any computer with Kubernetes | development, without the private network             |

`nishir` and `kishar` run RKE2. The profiles in
[`machines`](https://github.com/shikanime-labs/machines) turn a NixOS machine
into one of their nodes: RKE2, its network, name resolution and Flux. `shana`
has no NixOS: Cluster API, on `nishir`, makes it from ordinary Ubuntu machines.

```mermaid
flowchart LR
  subgraph nishir
    CP["Servers: control plane"]
    BIG["Nodes for the large model"]
    SMALL["Nodes for small models"]
  end
  subgraph kishar
    PI["Raspberry Pis: control plane"]
  end
```

With three servers in the control plane, `nishir` goes on when one is lost. With
two lost, what runs keeps running but nothing can change.

## What the platform provides

These run on `nishir` before any service does:

| Need                       | Done by                                                       |
| -------------------------- | ------------------------------------------------------------- |
| applying Git               | Flux                                                          |
| receiving requests         | Envoy Gateway, Tailscale operator                             |
| routing to AI models       | Envoy AI Gateway                                              |
| certificates               | cert-manager, trust-manager                                   |
| public DNS records         | external-dns, in Cloudflare                                   |
| storage                    | Longhorn, local-path-provisioner                              |
| databases                  | CloudNativePG, and an operator for Valkey                     |
| safe defaults for pods     | Kubernetes admission policies, Gatekeeper                     |
| sizing and spreading work  | Vertical Pod Autoscaler, descheduler                          |
| sharing graphics chips     | Node Feature Discovery, resource drivers of AMD and Intel     |
| virtual machines           | KubeVirt and CDI                                              |
| other clusters             | Cluster API                                                   |
| metrics, logs, dashboards  | VictoriaMetrics, VictoriaLogs, Grafana operator               |

A pod gets safe values for what it leaves unset, such as a read-only disk and no
extra privileges. An app that needs more must ask for it.

## How the files are laid out

| Folder            | Holds                                                    |
| ----------------- | -------------------------------------------------------- |
| `apps/`           | one folder for each service                              |
| `infrastructure/` | the installation of each platform part above             |
| `configs/`        | their settings: storage classes, issuers, alerts         |
| `clusters/`       | for each cluster, the list of what it gets               |

An app has these kinds of folder:

- `base/`: what is the same everywhere
- `components/`: what the app can do without, such as sign-in, a database or
  monitoring
- `overlays/<cluster>/`: secrets, names and sizes for one cluster

## What's next

- [Add a service](./guides/add-a-service.md)
- [Services](../services/index.md): what runs on `nishir`
- [The development
  cluster](https://github.com/shikanime-labs/manifests#development-cluster), in
  the README of `manifests`
