---
sidebar_position: 3
---

# Clusters

All three clusters run RKE2, and Flux fills them from
[`manifests`](https://github.com/shikanime-labs/manifests).

| Cluster  | Where                      | What it is for                                    |
| -------- | -------------------------- | ------------------------------------------------- |
| `nishir` | the mini PCs at home       | everything: all the [services](../services/)      |
| `kishar` | the Raspberry Pis at home  | only its foundation so far: scaling, certificates |
| `shana`  | virtual machines at Hetzner | only the platform so far, no services            |

```mermaid
flowchart LR
  subgraph nishir
    CP["3 servers: control plane"]
    BIG["2 nodes: large model"]
    SMALL["3 nodes: small models"]
  end
  subgraph kishar
    PI["3 Raspberry Pis: control plane"]
  end
  subgraph shana
    HC["1 control plane, 2 workers"]
  end
  nishir -->|Cluster API creates| shana
  shana -->|metrics and logs| nishir
```

With three servers in the control plane, `nishir` goes on when one is lost. With
two lost, what runs keeps running but nothing can change.

[knix](https://github.com/shikanime-labs/knix) turns a NixOS machine into a
node: RKE2, its network, name resolution and Flux. `shana` has no NixOS: Cluster
API makes it from ordinary Ubuntu machines.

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
| databases                  | CloudNativePG                                                 |
| safe defaults for pods     | Gatekeeper                                                    |
| sizing and spreading work  | Vertical Pod Autoscaler, descheduler                          |
| finding graphics chips     | Node Feature Discovery                                        |
| virtual machines           | KubeVirt and CDI                                              |
| other clusters             | Cluster API                                                   |
| metrics, logs, dashboards  | VictoriaMetrics, VictoriaLogs, Grafana operator               |

Gatekeeper changes pods as they arrive: a read-only disk, no extra privileges,
no access to the machine's network. An app that needs more must ask for it.

## How the files are laid out

| Folder            | Holds                                                    |
| ----------------- | -------------------------------------------------------- |
| `apps/`           | one folder for each service                              |
| `infrastructure/` | the installation of each platform part above             |
| `configs/`        | their settings: storage classes, issuers, alerts         |
| `clusters/`       | for each cluster, the list of what it gets               |

An app has three kinds of folder:

- `base/`: what is the same everywhere
- `components/`: what the app can do without, such as sign-in, a database or
  monitoring
- `overlays/<cluster>/`: secrets, names and sizes for one cluster

## Add a service

1. Create `apps/<app>/base/` with the workload, its Service, its route and a
   `vpa.yaml`.
2. Put sign-in, database and monitoring in `components/`.
3. Add `overlays/nishir/` with its certificate, its gateway and its encrypted
   secrets, and `overlays/nishir-tailnet/` for the private network.
4. Add a Flux `Kustomization` for it in `clusters/nishir/overlays/tailnet/`,
   with what it must wait for.
5. Add its address to the [probes](./observability).

The rules that reviewers check are in the repository's
[AGENTS.md](https://github.com/shikanime-labs/manifests/blob/main/AGENTS.md).
