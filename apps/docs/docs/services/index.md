---
sidebar_position: 1
sidebar_label: Overview
---

# Services

What runs on the cluster `nishir`. These services are private: they are on the
studio's own [network](../infrastructure/network), not on the internet. The
public apps are under [Products](../products/).

## AI and agents

| Service                     | What it does                                                  |
| --------------------------- | ------------------------------------------------------------- |
| [Inference](./inference)    | one address for all AI models, local or not                   |
| Gufo, llama.cpp, whisper.cpp | run the local models                                         |
| [Agents](./agents)          | Hermes Agent, as `automata`                                   |
| Honcho                      | what the agents [remember](./agents#memory)                   |
| MCP servers                 | let agents read Kubernetes, Flux and Grafana                  |

## Code

| Service      | What it does                                                               |
| ------------ | -------------------------------------------------------------------------- |
| Forgejo      | the studio's own code forge                                                |
| Gitea Mirror | copies the GitHub repositories to it, with their issues and pull requests  |

GitHub is where the work happens. The forge is the copy that is left if GitHub
is not there, and machines can update from it.

## People and files

| Service               | What it does                                                    |
| --------------------- | --------------------------------------------------------------- |
| Synapse               | Matrix server, for messages                                     |
| mautrix               | bridges to other messengers, such as Discord, Signal and Slack  |
| [Immich](./media)     | photos                                                          |
| [Jellyfin](./media)   | films, series and music                                         |
| Copyparty             | shared files, over the web and FTP                              |
| Syncthing             | keeps folders the same on several devices                       |
| Vaultwarden           | passwords                                                       |

## Foundation

| Service          | What it does                                                             |
| ---------------- | ------------------------------------------------------------------------ |
| Authelia, lldap  | [sign-in](../infrastructure/identity-secrets) for these services         |
| Blocky           | [name resolution](../infrastructure/network#names-and-certificates)      |
| Grafana          | [dashboards](../infrastructure/observability)                            |
| blackbox         | checks that every service answers                                        |

## Where to look

Each service is a folder of
[`apps/`](https://github.com/shikanime-labs/manifests/tree/main/apps) in
`manifests`. Most have a README with their parts, storage and access. To add
one, see [Clusters](../infrastructure/clusters#add-a-service).
