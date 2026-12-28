---
sidebar_position: 1
sidebar_label: Overview
---

# Services

Services are what runs on the cluster `nishir`. They're private: you reach them
on the studio's own [network](../infrastructure/network.md), not on the
internet. The public apps are under [Products](../products/index.md).

## AI and agents

| Service                      | What it does                                   |
| ---------------------------- | ---------------------------------------------- |
| [Inference](./inference.md)  | one address for all AI models, local or not    |
| Gufo, llama.cpp, whisper.cpp | run the local models                           |
| [Agents](./agents.md)        | Hermes Agent, as `automata`                    |
| Honcho                       | what the agents [remember](./agents.md#memory) |
| MCP servers                  | let agents read Kubernetes, Flux and Grafana   |

## Code

| Service      | What it does                                                               |
| ------------ | -------------------------------------------------------------------------- |
| Forgejo      | the studio's own code forge                                                |
| Gitea Mirror | copies the GitHub repositories to it, with their issues and pull requests  |

GitHub is where the work happens. The forge is the copy that is left if GitHub
is not there, and machines can update from it.

## People and files

| Service                | What it does                                                   |
| ---------------------- | -------------------------------------------------------------- |
| Synapse                | Matrix server, for messages                                    |
| mautrix                | bridges to other messengers, such as Discord, Signal and Slack |
| [Immich](./media.md)   | photos                                                         |
| [Jellyfin](./media.md) | films, series and music                                        |
| Copyparty              | shared files, over the web and FTP                             |
| Syncthing              | keeps folders the same on several devices                      |
| Vaultwarden            | passwords                                                      |

## Foundation

| Service         | What it does                                                           |
| --------------- | ---------------------------------------------------------------------- |
| Authelia, lldap | [sign-in](../infrastructure/identity-secrets.md) for these services    |
| Blocky          | [name resolution](../infrastructure/network.md#names-and-certificates) |
| Grafana         | [dashboards](../infrastructure/observability.md)                       |
| blackbox        | checks that every service answers                                      |

## Where the files are

Each service is a folder of
[`apps/`](https://github.com/shikanime-labs/manifests/tree/main/apps) in
`manifests`. Most have a README with their parts, storage and access.

## Common tasks

- [Add a service](../infrastructure/guides/add-a-service.md)
- [Add a model](./guides/add-a-model.md)
