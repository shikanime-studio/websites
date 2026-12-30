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
  W -->|sign-in, notifications| ACC[Accounts]
  W -->|busy times, events| G[Google Calendar]
  W -->|files, in someone's name| T[Transfert]
  W -->|projects and people, in someone's name| ACC
  B -->|files of a folder| T
  W -->|names of places| M[OpenStreetMap, by Photon]
  B -->|map, once it is opened| GM[Google Maps]
  W -->|conventions| RE[Reiya]
  W -->|flags| F[Cloudflare Flagship]
```

## The data

```mermaid
erDiagram
  user ||--o{ sortie : "leads, asked"
  sortie ||--o{ sortie_cast : "call sheet"
  sortie ||--o{ sortie_attendee : "joined by link"
  sortie ||--o{ sortie_invite : "links by role"
  sortie ||--o{ sortie_photo : delivers
  sortie ||--o{ sortie_delivery : "sent with Transfert"
  sortie ||--o| sortie_project : "keeps its files in"
  sortie ||--o{ sortie_character : shows
  sortie_character }o--|| character : is
  character }o--o| series : "comes from"
  sortie ||--o{ sortie_location : "shared positions"
  sortie ||--o{ sortie_calendar : "read for"
  sortie_calendar ||--o{ sortie_busy_time : contains
  user ||--o| photographer_profile : has
```

## Steps

```mermaid
stateDiagram-v2
  [*] --> requested: asked of a photographer
  [*] --> accepted: run by yourself
  requested --> accepted
  accepted --> scheduled: has a date
  scheduled --> completed: its date has passed
  completed --> delivered: photos or files came, shoots only
```

Only a request waits for someone: its photographer accepts it. Everything after
that comes by itself, so nobody marks a sortie as done.

`src/lib/sortie/moment.ts` works it out when a sortie is read. Nothing of it is
stored, so moving the date brings a sortie back. The day of a sortie goes from
midnight to midnight on the clocks there. One that goes on after midnight has
the next day too.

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
- Its owner, and nobody else, is told why: the permission ended (`expired`), was
  not given (`refused`), the account has no calendar (`absent`), Google doesn't
  let the studio in (`closed`), or there was no answer (`unreachable`). The
  Worker logs the same word, with the reasons that Google gave.
- Of several Google accounts, the one connected last is read.
- Each busy time keeps when it was first seen. That is how a clash is told from
  something that was there when the date was chosen.
- The date is kept even when the event could not be written.

## Finding a guest

```mermaid
sequenceDiagram
  participant P as Page
  participant W as Worker
  participant A as Accounts
  P->>W: whom can I invite again?
  W-->>P: guests of their own sorties, with addresses
  P->>P: match what is typed
  P->>W: who has this name?
  W->>A: find, in someone's name
  A-->>W: people who agreed: id, name, picture
  W-->>P: the same, with an address only if they know it
  P->>W: invite the one who was picked
  W->>A: name and address
```

- An address that is typed never goes to Accounts. A name goes there once
  someone stops typing, and after they allowed it.
- The way to allow it is offered only once a name was looked for, as most guests
  are found without it.
- Without an answer in three seconds, or without a connection, the people from
  earlier sorties are offered alone.

## A photographer's page

The page is at the handle that its photographer has in Accounts. Sorties asks
Accounts whose handle it is, in its own name, and shows the profile of that
person. `photographer_profile` keeps a copy of the handle: it counts while
Accounts doesn't answer, and for someone who has no handle there yet. The rule
is in `src/lib/people/handles.ts`.

## Files

The files are in Transfert, and `sortie_delivery` only keeps which transfers
belong to a sortie: any number of them. The browser gives each file to Sorties,
which passes it on with the token of the person, so the token never reaches the
page. [Transfert](../transfert/architecture.md#sending-from-another-app) shows
how the permission works.

A transfer is shown to the others when its last file has arrived. The list is
made for who asks: `membersOf` says who is on the sortie, and nobody else learns
that there are files.

### In a folder

`sortie_project` says which project of Accounts keeps the files of a sortie, and
who made it. The page then lists and adds files in Transfert itself, as who is
signed in there: the server of Sorties never has them, and can't read them.

```mermaid
sequenceDiagram
  participant P as Page
  participant W as Worker
  participant A as Accounts
  participant T as Transfert
  P->>W: make the folder
  W->>A: make a project, put the people in it
  P->>T: which projects have a folder?
  P->>T: list and add files
  P->>W: files were added
  W->>W: tell the others
```

- `members` has who Sorties put in the project, and as what. Accounts is asked
  only for what differs from who is on the sortie now, when someone joins or
  leaves, and again when someone looks if that failed.
- People whom the owner added or removed in Accounts are left alone.
- A project has a folder only if its owner has a drive. Sorties can't know that
  before, so it offers the way back to links.
- Fade is only linked to. It finds the photos in Transfert.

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

An address with `?convention=` only fills in the start page. Nothing is made until
someone presses the button.

## Rights

| Right          | Comes from                                           |
| -------------- | ---------------------------------------------------- |
| Read           | the token of the link, 24 characters                 |
| Take part      | joining by the link, or an invitation with a role    |
| Run            | being the photographer or the client of the sortie   |

`membersOf` and `standingOf` in `src/lib/database.ts` answer who is what.
Accounts says who someone is. Google is only linked to that account, and never
creates one. Reading a calendar and writing an event are two separate
permissions.
