---
position: 1
label: Overview
---

# Services

Services are what runs on the cluster `nishir`. They're private: you reach them
on the studio's own [network](../infrastructure/network.md), and only a few are
[open to the internet](../infrastructure/network.md#open-to-the-internet). The
public apps are under [Products](../products/index.md).

## Photos, files and media

| Service                                             | What it does                                        |
| --------------------------------------------------- | --------------------------------------------------- |
| [Immich](./immich.md)                               | keeps photos and videos from phones and cameras     |
| [Copyparty](./copyparty.md)                         | shares files, over the web, FTP and SFTP            |
| [Syncthing](./syncthing.md)                         | keeps folders the same on several devices           |
| [Jellyfin](./media.md)                              | plays films, series and music                       |
| [Seerr](./media.md)                                 | takes requests for films and series                 |
| [Radarr, Sonarr, Lidarr](./media.md)                | look after the films, the series and the music      |
| [Prowlarr, qBittorrent](./media.md)                 | search and download for them                        |
| [Bazarr, Metatube, Profilarr, Maintainerr](./media.md) | subtitles, descriptions, quality and cleaning up |

## People

| Service                         | What it does                                                   |
| ------------------------------- | -------------------------------------------------------------- |
| [Synapse](./messages.md)        | Matrix server, for messages                                    |
| [mautrix](./messages.md)        | bridges to other messengers, such as Discord, Signal and Slack |
| [Vaultwarden](./vaultwarden.md) | passwords                                                      |

## Code

| Service                                       | What it does                                                              |
| --------------------------------------------- | ------------------------------------------------------------------------- |
| [Forgejo](./forgejo.md)                       | the studio's own code forge                                               |
| [Gitea Mirror](./forgejo.md#the-mirror)       | copies the GitHub repositories to it, with their issues and pull requests |
| [Forgejo Runner](./forgejo.md#the-runner)     | runs the jobs of the forge                                                |

## AI and agents

| Service                                                 | What it does                                                 |
| ------------------------------------------------------- | ------------------------------------------------------------ |
| [Inference](./inference.md)                             | one address for all AI models, local or not                  |
| [Gufo, llama.cpp, whisper.cpp](./inference.md#the-local-models) | run the local models                                 |
| [Agents](./agents.md)                                   | Hermes Agent, as `automata`                                  |
| [Honcho](./agents.md#memory)                            | what the agents remember                                     |
| [MCP servers](./inference.md#tools)                     | let agents read Kubernetes, Flux, Grafana and more           |

## What the others stand on

| Service                                     | What it does                                       |
| ------------------------------------------- | -------------------------------------------------- |
| [Authelia, lldap](./foundation.md#sign-in)  | sign-in for these services                         |
| [Blocky](./foundation.md#names)             | turns names into addresses, and blocks advertising |
| [Grafana](./foundation.md#watching)         | dashboards                                         |
| [blackbox](./foundation.md#watching)        | checks that the services answer                  |
| [Operators](./foundation.md#operators)      | run databases, volumes, certificates and gateways  |

## Where the files are

Each service is a folder of
[`apps/`](https://github.com/shikanime-labs/manifests/tree/main/apps) in
`manifests`. Most have a README with their parts, storage and access. The
operators are in
[`infrastructure/`](https://github.com/shikanime-labs/manifests/tree/main/infrastructure).

## Common tasks

- [Add a service](../infrastructure/guides/add-a-service.md)
- [Add a model](./guides/add-a-model.md)
- [Give skills to a service agent](./guides/give-skills-to-an-agent.md)
