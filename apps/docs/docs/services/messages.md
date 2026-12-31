---
position: 8
---

# Messages

People and agents talk on [Matrix](https://matrix.org), an open standard for
messages. Synapse is the studio's server, and the mautrix bridges bring in other
messengers, so that all conversations are in one app.

```mermaid
flowchart LR
  E[Matrix app] --> S[Synapse]
  H[automata] --> S
  S <--> B[mautrix bridges]
  B <--> X[Other messengers]
  S --> DB[(PostgreSQL)]
```

| Service | Does                                                                                           |
| ------- | ---------------------------------------------------------------------------------------------- |
| Synapse | keeps accounts, rooms and messages, and talks with other Matrix servers                        |
| mautrix | one bridge for each messenger: Discord, Google Chat, LinkedIn, Meta, Signal, Slack, WhatsApp, X |

## At a glance

| About | In short |
| ----------- | ---------------------------------------------------------------------------------------- |
| Used from   | any Matrix app                                                                           |
| Sign-in     | [Authelia](./foundation.md#sign-in)                                                      |
| Data        | a PostgreSQL database for the server and for each bridge, and a volume for files         |
| If it stops | messages can't be sent here; the other messengers go on in their own apps                |
| Folders     | `synapse`, `synapse-postgres`, `mautrix`                                                 |

## Good to know

- **A bridge acts as the person.** It uses that person's account of the other
  messenger, so only one copy of it may run.
- **Rooms can be encrypted.** The server then keeps messages that it can't read.
- **Agents are members like others.** [`automata`](./agents.md) reads and answers
  in the rooms that it was invited to.
