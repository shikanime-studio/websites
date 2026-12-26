---
sidebar_position: 3
---

# Repositories

## Products

In [shikanime-studio](https://github.com/shikanime-studio).

| Repository                                                    | What it holds                                                   |
| ------------------------------------------------------------- | --------------------------------------------------------------- |
| [websites](https://github.com/shikanime-studio/websites)      | the nine web apps and what they share: [Products](../products/) |
| [hakurei](https://github.com/shikanime-studio/hakurei)        | the game: [Hakurei](../products/hakurei)                        |

## Infrastructure

In [shikanime-labs](https://github.com/shikanime-labs), like all those below.

| Repository                                                                    | What it holds                                                              |
| ----------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| [machines](https://github.com/shikanime-labs/machines)                        | every machine, in Nix: [Machines](../infrastructure/machines)              |
| [knix](https://github.com/shikanime-labs/knix)                                | the NixOS module that makes a machine a Kubernetes node                    |
| [manifests](https://github.com/shikanime-labs/manifests)                      | everything on the clusters: [Clusters](../infrastructure/clusters)         |
| [tailnet](https://github.com/shikanime-labs/tailnet)                          | who may reach what on the [private network](../infrastructure/network)     |
| [dashboards](https://github.com/shikanime-labs/dashboards)                    | Grafana dashboards: [Observability](../infrastructure/observability)       |
| [identities](https://github.com/shikanime-labs/identities)                    | names and signing keys for commits, encrypted                              |
| [tailscale-gateway](https://github.com/shikanime-labs/tailscale-gateway)      | a Kubernetes controller that opens a gateway on Tailscale                  |

## Tools

| Repository                                                          | What it holds                                                          |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| [actions](https://github.com/shikanime-labs/actions)                | GitHub Actions that every repository uses: [Checks](../contributing/ci) |
| [skills](https://github.com/shikanime-labs/skills)                  | instructions for agents: [Skills](../contributing/skills)              |
| [devlib](https://github.com/shikanime-labs/devlib)                  | development shells, formatters and generated files, for all repositories |
| [wharf](https://github.com/shikanime-labs/wharf)                    | builds container images from Nix                                       |
| [xqbit](https://github.com/shikanime-labs/xqbit)                    | clears broken downloads in qBittorrent                                 |
| [minishells](https://github.com/shikanime-labs/minishells)          | development shells for other open source projects                      |
| [enhancements](https://github.com/shikanime-labs/enhancements)      | proposals for large changes: [Making a change](../contributing/)       |

## How they use each other

```mermaid
flowchart LR
  DEV[devlib] -->|shells, formatters| ALL[every repository]
  ACT[actions] -->|checks| ALL
  KNIX[knix] --> MAC[machines]
  ID[identities] --> MAC
  WHARF[wharf] -->|builds the images of| MAC
  MAC -->|images| MAN[manifests]
  MAC -->|nodes| CL[clusters]
  MAN -->|contents| CL
  DASH[dashboards] -->|by version| MAN
  SK[skills] -->|agents install| AG[agents]
```
