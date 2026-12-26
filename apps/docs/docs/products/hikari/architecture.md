---
sidebar_position: 3
sidebar_label: Architecture
---

# Hikari: architecture

One Worker serves the pages and the API, with a D1 database and an R2 bucket
that are both named `hikari`.

```mermaid
flowchart LR
  B[Browser] --> W[Worker: hikari]
  W --> D1[(D1: commissions, cast, invites, profiles)]
  W --> R2[(R2: photos)]
  W -->|sign-in| ACC[Accounts Center or Google]
  W -->|places| M[Google Maps or OpenStreetMap]
```

- Steps are checked in `src/lib/hikari.ts`. Tokens, time zones and calendar
  files are in `src/lib/sharing.ts`.
- The shared link holds a token, and knowing it is enough to read the shoot.
- The map and the calendar are plain Google links. No calendar is read.

The tables are those of [Sorties](../sorties/architecture#the-data), without the
two for calendars.
