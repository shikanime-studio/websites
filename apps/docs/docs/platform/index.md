---
sidebar_position: 1
sidebar_label: Start here
slug: /
---

# Shikanime Studio docs

Shikanime Studio makes apps, mostly for people who take photos, and a game. It
also runs its own machines, clusters and tools. One person runs all of it, with
the help of AI agents.

These pages say what exists, how it is built and how to change it.

## What do you want to do?

| I want to                                | Go to                                             |
| ---------------------------------------- | ------------------------------------------------- |
| use an app, or know its limits           | [Products](../products/)                          |
| see how the parts fit together           | [The whole system](../platform/system-map)                  |
| know what the machines and clusters are  | [Infrastructure](../infrastructure/)              |
| know what runs on the clusters           | [Services](../services/)                          |
| change something                         | [Making a change](../contributing/)               |
| find the code                            | [Repositories](../platform/repositories)                    |
| look up a word                           | [Glossary](../platform/glossary)                            |

## In short

- **Nine web apps**, on Cloudflare: photo editing, file sending, outings, merch,
  one sign-in for all, and this site. See [Products](../products/).
- **One game**, [Hakurei](../products/hakurei), written in Rust.
- **A fleet of machines** at home, described in Nix: mini PCs, Raspberry Pis, a
  laptop and a Mac. See [Machines](../infrastructure/machines).
- **Three Kubernetes clusters**, two on those machines and one at Hetzner. See
  [Clusters](../infrastructure/clusters).
- **Self-hosted services** on the main cluster: a code forge, messages, photos,
  AI models, and the agents. See [Services](../services/).

Two rules hold everywhere:

1. **Git is the only way in.** A merge changes a machine, a cluster or an app.
   Nobody edits them by hand. See [Delivery](../infrastructure/delivery).
2. **The apps don't depend on the machines.** They run on Cloudflare, so they
   stay up when everything at home is off.
