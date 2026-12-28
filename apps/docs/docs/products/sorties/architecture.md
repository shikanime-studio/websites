---
sidebar_position: 3
sidebar_label: Architecture
---

# Sorties architecture

One Worker serves the pages and the API.

```mermaid
flowchart LR
  B[Browser] -->|Effect RPC, photos| W[Worker: sorties]
  W --> D1[(D1: sorties)]
  W --> R2[(R2: sorties)]
  W -->|sign-in| ACC[Accounts Center]
  W -->|busy times, events| G[Google Calendar]
  W -->|files, in someone's name| T[Transfert]
  W -->|names of places| M[OpenStreetMap, by Photon]
  B -->|map, once it is opened| GM[Google Maps]
  W -->|conventions| RE[Reiya]
  W -->|flags| F[Cloudflare Flagship]
```

## The data

```mermaid
erDiagram
  user ||--o{ sorties : "photographer, client"
  sorties ||--o{ sortie_cast : "call sheet"
  sorties ||--o{ sortie_attendees : "joined by link"
  sorties ||--o{ sortie_invites : "links by role"
  sorties ||--o{ sortie_photos : delivers
  sorties ||--o{ sortie_deliveries : "sent with Transfert"
  sorties ||--o{ sortie_characters : shows
  sortie_characters }o--|| characters : is
  characters }o--o| series : "comes from"
  sorties ||--o{ sortie_locations : "shared positions"
  sorties ||--o{ sortie_calendars : "read for"
  sortie_calendars ||--o{ sortie_busy : contains
  user ||--o| photographer_profiles : has
```

## Steps

```mermaid
stateDiagram-v2
  [*] --> requested: asked of a photographer
  [*] --> accepted: run by yourself
  requested --> accepted
  accepted --> scheduled: has a date
  accepted --> completed
  scheduled --> completed
  completed --> delivered: shoots only
```

The photographer moves a sortie forward. Choosing a date in the planner does it
too, from accepted to scheduled.

## Finding a date

```mermaid
sequenceDiagram
  participant P as Page
  participant W as Worker
  participant G as Google
  participant D as D1
  P->>W: refresh the plan
  W->>G: busy times of each linked calendar
  G-->>W: start and end, no titles
  W->>D: add the new ones, delete those that are gone
  P->>W: get the plan
  W-->>P: who is busy, and when
  P->>P: find the times everyone is free
```

- A calendar is not read again for ten minutes, unless someone asks.
- One that can't be read is marked as failed. It does not stop the others, and
  does not count as free.
- Each busy time keeps when it was first seen. That is how a clash is told from
  something that was there when the date was chosen.
- The date is kept even when the event could not be written.

## Files

The files are in Transfert, and `sortie_deliveries` only keeps which transfers
belong to a sortie: any number of them. The browser gives each file to Sorties,
which passes it on with the token of the person, so the token never reaches the
page. [Transfert](../transfert/architecture.md#sending-from-another-app) shows
how the permission works.

A transfer is shown to the others when its last file has arrived. The list is
made for who asks: `membersOf` says who is on the sortie, and nobody else learns
that there are files.

## Changes without a connection

`src/lib/changes.ts` lists the changes that can wait on the device. The server
makes the same of each, once or twice, because the page sends it again when the
answer got lost:

- a new sortie brings the end of its own link, which is unique;
- a step that was reached already, or leaving twice, is a success;
- the others say what something becomes, so the last one counts.

`src/lib/outbox.ts` sends them. How they wait is in
[`packages/app`](https://github.com/shikanime-studio/websites/tree/main/packages/app#changes-without-a-connection).

## Conventions

A sortie to a convention keeps only its name in Reiya, in `convention_slug`.
Its days, booths and merch are asked of Reiya each time, by the server, so they
follow what changes there. They are public: no permission is involved. What
Reiya answers is checked before it is used, and a sortie still opens when Reiya
does not answer.

An address with `?convention=` only fills in the form. Nothing is made until
someone presses the button.

## Rights

| Right          | Comes from                                           |
| -------------- | ---------------------------------------------------- |
| Read           | the token of the link, 24 characters                 |
| Take part      | joining by the link, or an invitation with a role    |
| Run            | being the photographer or the client of the sortie   |

`membersOf` and `standingOf` in `src/lib/database.ts` answer who is what. The
Accounts Center says who someone is. Google is only linked to that account, and
never creates one. Reading a calendar and writing an event are two separate
permissions.
