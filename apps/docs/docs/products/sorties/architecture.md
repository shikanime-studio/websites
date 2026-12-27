---
sidebar_position: 3
sidebar_label: Architecture
---

# Sorties: architecture

One Worker serves the pages and the API.

```mermaid
flowchart LR
  B[Browser] -->|Effect RPC, photos| W[Worker: sorties]
  H[Worker: hikari] -->|same page| W
  W --> D1[(D1: hikari)]
  W --> R2[(R2: hikari)]
  W -->|sign-in| ACC[Accounts Center]
  W -->|busy times, events| G[Google Calendar]
  W -->|places| M[Google Maps or OpenStreetMap]
  W -->|flags| F[Cloudflare Flagship]
```

## What it took over from Hikari

The database and the bucket are still named `hikari`. The Worker of that name
only sends its visitors to the same page on Sorties.

A shoot is a row of `commissions`. `src/schema.ts` gives the tables new names in
the code and leaves them as they are in the database, so no data has to move and
shared links keep working. Migration `0007_sorties_planner` adds columns with
defaults and two tables.

## The data

```mermaid
erDiagram
  user ||--o{ commissions : "photographer, client"
  commissions ||--o{ commission_cast : "call sheet"
  commissions ||--o{ commission_attendees : "joined by link"
  commissions ||--o{ commission_invites : "links by role"
  commissions ||--o{ commission_photos : delivers
  commissions ||--o{ commission_characters : shows
  commission_characters }o--|| characters : is
  characters }o--o| series : "comes from"
  commissions ||--o{ commission_locations : "shared positions"
  commissions ||--o{ sortie_calendars : "read for"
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
