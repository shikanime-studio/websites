---
sidebar_position: 1
sidebar_label: Home
---

# Shikanime Studio documentation

Learn to use the apps of Shikanime Studio, see how they and the infrastructure
behind them are built, and change them.

## Get started

| I want to                   | Start here                                                         |
| --------------------------- | ------------------------------------------------------------------ |
| edit a photo                | [Get started with Fade](https://fade.shikanime.studio/guide/get-started)           |
| send files with a link      | [Get started with Transfert](https://transfert.shikanime.studio/guide/get-started) |
| plan to go out with friends | [Get started with Sorties](https://sorties.shikanime.studio/guide/get-started)     |
| change the code of anything | [Set up your computer](../contributing/get-started.md)             |
| understand the whole system | [System overview](./system-map.md)                                 |

## Browse the docs

| Section                                      | What's in it                                                       |
| -------------------------------------------- | ------------------------------------------------------------------ |
| [Products](../products/index.md)             | the web apps, and [Hakurei](../products/hakurei/index.md), a game        |
| [Infrastructure](../infrastructure/index.md) | machines, clusters, network, storage and delivery                  |
| [Services](../services/index.md)             | what runs on the main cluster: AI models, agents, photos, messages |
| [Contributing](../contributing/index.md)     | how to make a change, the checks, and how to write docs            |

## About the studio

Shikanime Studio makes apps, mostly for people who take photos, and a game.
Shikanime Labs is its division for infrastructure, tools and research. One
person runs all of it, with the help of AI [agents](../services/agents.md).

Two rules hold everywhere:

1. **Git is the only way in.** A merge changes a machine, a cluster or an app.
   Nobody edits them by hand. See [Delivery](../infrastructure/delivery.md).
2. **The apps don't depend on the machines.** They run on Cloudflare, so they
   stay up when everything at home is off.

## Look something up

- [Repositories](./repositories.md): where the code is
- [Glossary](./glossary.md): what a name or a word means
- [History](./history.md): how the studio began, and what it learned
