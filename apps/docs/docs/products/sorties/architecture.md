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
  W -->|sign-in, notifications| ACC[Accounts Center]
  W -->|busy times, events| G[Google Calendar]
  W -->|files, in someone's name| T[Transfert]
  W -->|projects and people, in someone's name| ACC
  B -->|files of a folder| T
  W -->|names of places| M[OpenStreetMap, by Photon]
  B -->|map, once it is opened| GM[Google Maps]
  W -->|cards| RE[Reiya]
  W -->|flags| F[Cloudflare Flagship]
```

## The data

```mermaid
erDiagram
  user ||--o{ sortie : "photographer, client"
  sortie ||--o{ sortie_cast : "call sheet"
  sortie ||--o{ sortie_attendee : "joined by link"
  sortie ||--o{ sortie_subject : "is about"
  sortie ||--o{ sortie_invite : "links by role"
  sortie ||--o{ sortie_photo : delivers
  sortie ||--o{ sortie_delivery : "sent with Transfert"
  sortie ||--o| sortie_folder : "keeps its files in"
  sortie ||--o{ sortie_character : shows
  sortie_character }o--|| character : is
  character }o--o| series : "comes from"
  sortie ||--o{ sortie_location : "shared positions"
  sortie ||--o{ sortie_calendar : "read for"
  sortie_calendar ||--o{ sortie_busy : contains
  user ||--o| photographer_profile : has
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

`sortie_folder` says which project of Accounts keeps the files of a sortie, and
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

- `seats` has who Sorties put in the project, and as what. Accounts is asked only
  for what differs from who is on the sortie now, when someone joins or leaves,
  and again when someone looks if that failed.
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

## What a sortie is about

A sortie can be about things in other apps, such as a convention in Reiya.
Sorties knows nothing of conventions. It keeps in `sortie_subject` which app has
the thing and its key there, and asks that app for a card each time.

```mermaid
sequenceDiagram
  participant B as Browser
  participant S as Sorties
  participant A as The other app
  B->>S: getSubject(app, key, language)
  S->>A: card(key, language) at /rpc/subjects
  A-->>S: title, days, place, facts, pictures
  S-->>B: the card, checked
```

The card is written in the language of the reader, and follows what changes in
the other app. It is public: no permission is involved. It leads to a path, and
Sorties adds the site of the app itself, so a card can't lead elsewhere. A
sortie still opens when the other app does not answer, or has the thing no more.

An address with `?about=reiya:japan-expo-paris-2027` only fills in the form from
the card. Nothing is made until someone presses the button.

To let another app join:

1. Add its id in Accounts to `SubjectAppSchema`, and its name to `subjectApps`,
   in `packages/app/src/access/subjects.ts`.
2. Answer `SubjectRpcs` at `/rpc/subjects` in that app. Reiya does it in
   `src/rpc/subjects.ts`.
3. Add its site to `SUBJECT_SITES` in `src/lib/config.ts` of Sorties.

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
