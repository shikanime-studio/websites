---
sidebar_position: 3
---

# Agents

Agents do part of the studio's work: they look at alerts, triage issues, open
pull requests and answer messages. They run on
[Hermes Agent](https://hermes-agent.nousresearch.com/docs).

There is one on each machine, and a main one, `automata`, on the cluster.

```mermaid
flowchart TB
  P[People] -->|Discord, Matrix, email| AU[automata, on nishir]
  GH[GitHub] -->|webhooks| AU
  P --> WS[Agents on workstations]
  AU <-->|A2A| N[Agents on the nodes]
  WS -->|A2A| AU
  AU & WS & N --> INF[Inference gateway]
  AU & WS & N --> HO[Honcho: memory]
  AU -->|pull requests| GH
```

## automata

`automata` is a pod like any other service. It gets messages and webhooks, and
runs jobs at set times. It works inside its own container. When a job needs a
real machine, it asks the agent on that machine.

It is described in two places:

| What                                 | Where                                 |
| ------------------------------------ | ------------------------------------- |
| settings, accounts, access           | `apps/hermes-agent` in `manifests`    |
| the program and its tools, as an image | `machines`                          |

Its skills come from [`skills`](../contributing/skills.md), and it updates them
by itself. Its memory, sessions and jobs are on its volume.

**Never run a second `automata`** with the same accounts: both would answer.

## The agents on the machines

They are part of each machine's Nix configuration, in `modules/home/ai.nix`. A
machine gets its agent, its models and its list of peers from the list of
[machines](../infrastructure/machines.md).

## Who may ask whom

| Agent on         | May ask                              |
| ---------------- | ------------------------------------ |
| a node           | the other nodes, `automata`          |
| `automata`       | the nodes                            |
| a workstation    | the other workstations, `automata`   |

So `automata` never asks a workstation. Two things enforce the table: the rules
of the [network](../infrastructure/network.md), and a token that every agent
checks.

The details are in
[a2a-mesh.md](https://github.com/shikanime-labs/machines/blob/main/docs/a2a-mesh.md).

## Memory

Agents forget everything when a session ends. Honcho remembers for them:

```mermaid
flowchart LR
  A[Agent] -->|messages| H[Honcho]
  H --> DB[(PostgreSQL)]
  D[Deriver] -->|reads new messages| DB
  D -->|asks a model| I[Inference gateway]
  D -->|writes what it learned| DB
  H -->|what matters now| A
```

- **Honcho** stores conversations and answers questions about them.
- **The deriver** reads new messages later and writes down what they say about
  each person and agent.

Honcho is for what happened. What should always be done is a
[skill](../contributing/skills.md), and what is true of a repository is in its
`AGENTS.md`.

## What an agent can't do

An agent works like any other contributor: a branch, a pull request, the same
checks. It can read the cluster, but changes it through Git. It does not approve
its own work.
