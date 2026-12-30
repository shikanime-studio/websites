---
sidebar_position: 10
sidebar_label: Continuity
---

# Continuity and recovery

Continuity is what keeps going when something breaks. Recovery is how the rest
comes back, in which order, and how much may be lost on the way. In French these
are two plans: the PCA (_plan de continuité d'activité_) and the PRA (_plan de
reprise d'activité_). Here they are one page, because one person runs both.

The method is the usual one, of the standard ISO 22301: say what matters, set
targets, look at what can go wrong, prepare, test, and correct. It starts from
what people need, not from the machines.

```mermaid
flowchart LR
  A[What matters] --> B[Targets]
  B --> C[What can go wrong]
  C --> D[Copies and plans]
  D --> E[Exercises and incidents]
  E -->|what was learned| A
```

## Targets

Two numbers say how good is good enough:

- **RTO**: how long a service may be gone
- **RPO**: how much of the latest work may be lost

> **Note:** These targets are a proposal. They follow from how often the
> [copies](./storage.md) are made, and exercises have still to confirm them.

| Group          | Services                                      | RTO, a part is lost | RTO, all is lost | RPO                            |
| -------------- | --------------------------------------------- | ------------------- | ---------------- | ------------------------------ |
| 1. Foundation  | Git, keys, network, cluster state             | 4 hours             | 1 day            | 12 hours for the cluster state |
| 2. Access      | passwords, sign-in, name resolution           | 1 hour              | 1 day            | 5 minutes                      |
| 3. People      | photos, messages, shared files, the forge     | 1 day               | 1 week           | 1 day, databases 5 minutes     |
| 4. Tools       | agents, AI models, dashboards                 | 1 day               | 1 week           | 1 day                          |
| 5. Replaceable | films, series, music, metrics, logs           | none                | none             | all of it                      |
| Public apps    | the [web apps](../products/index.md)          | 4 hours             | not affected     | 1 minute for records           |

"All is lost" counts from the moment there are machines to install. Buying them
comes on top.

A service gets the group of whoever would miss it first. What group 5 loses is
found again, not restored, so it costs no backup.

## What can go wrong

| Scenario                                | What carries on by itself                                       | What to do                                                                  |
| --------------------------------------- | --------------------------------------------------------------- | --------------------------------------------------------------------------- |
| One machine stops                       | most apps move, and databases switch to their second copy       | watch, then repair or replace the machine                                   |
| One disk or volume is damaged           | what has a second copy                                          | [restore](./guides/restore-data.md) the volume                              |
| Two servers of the control plane stop   | what runs keeps running, but nothing can change                 | bring one back; only if that fails, reset the control plane                 |
| A bad change or a deletion              | nothing: copies follow the change                               | [roll back](./guides/roll-back.md), then restore what was deleted           |
| Someone gets in, or a key leaks         | nothing                                                         | cut access, replace the keys, restore from before                           |
| Power or the internet is out at home    | the public apps, at Cloudflare                                  | wait; then check volumes before restarting anything                         |
| The home is lost                        | the public apps, Git, the backups outside                       | [recover](./guides/recover-from-an-outage.md) everything, in order          |
| GitHub, Hetzner or Cloudflare is away   | what runs at home; the forge has a copy of the code             | wait; nothing at home needs them to keep running                            |

Judge a new risk by how likely it is and how much it hurts. One that would stop
group 1 or 2, or lose data of group 3 for good, needs an answer in this table.

## What keeps things going

- **The cluster state** is on three servers. One can be lost.
- **Databases** run twice, on two machines, and send every change outside.
- **Volumes** are copied as their [class](./storage.md#volumes) says, and backed
  up outside the home.
- **Configuration** is in Git. A machine or a cluster is described there whole,
  so it's installed again, not repaired from memory.
- **Public apps** don't depend on the home at all.

## The order of recovery

A service can only come back after what it stands on. So recovery goes up, one
layer at a time, and each layer is checked before the next one starts:

```mermaid
flowchart TB
  K[1. Keys and accounts, kept outside] --> G[2. Git]
  G --> M[3. Machines and network]
  M --> C[4. Cluster state]
  C --> F[5. Storage, certificates, Flux]
  F --> D[6. Databases and volumes]
  D --> A[7. Access: passwords, sign-in, names]
  A --> P[8. People] --> T[9. Tools]
```

**The first step can't depend on the last.** Passwords and keys are kept by a
service that runs on the cluster, and the cluster needs keys to start. So the
rule is that the keys that open everything else also have a copy outside of it,
on something that opens without any service.

**Data comes before apps.** An app that starts on an empty volume makes new data
there, which then has to be merged with the old. Hold the apps back until their
data is in place.

## Who does what

One person decides and does the work. Agents help, and can prepare and check a
great deal, within two limits:

- They only look, until the person agrees to a step that restores, deletes,
  restarts or switches over.
- They stop when what they find doesn't match the plan.

The steps for agents are skills, next to the code that they concern:
[`manifests`](https://github.com/shikanime-labs/manifests/tree/main/.agents/skills)
for the cluster and its data, and
[`machines`](https://github.com/shikanime-labs/machines/tree/main/.agents/skills)
for the machines and the control plane.

## Keeping it true

A backup that was never restored is a hope. So the plan has a rhythm:

| When                                | What                                                                         |
| ----------------------------------- | ---------------------------------------------------------------------------- |
| every three months                  | restore something, a different service each time                              |
| once a year                         | talk through the loss of the home, and read this page again                  |
| after an incident or an exercise    | write down what happened, and correct this page and the skills               |
| when a service or a provider is new | give it a group, targets and a copy, before people rely on it                |

[Test a recovery](./guides/test-a-recovery.md) says how. Compare the time and
the loss that you measured with the targets. When they don't match, change the
setup or the target, and say which.

## What's next

- [Recover from an outage](./guides/recover-from-an-outage.md)
- [Test a recovery](./guides/test-a-recovery.md)
- [Storage and backups](./storage.md)
