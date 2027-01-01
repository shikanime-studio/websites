---
position: 3
label: Architecture
---

# Sorties architecture

One Worker serves the pages and the API. One object for each sortie, `LivePositions`,
connects the people who look for each other on the day.

```mermaid
flowchart LR
  B[Browser] -->|Effect RPC, files| W[Worker: sorties]
  B <-->|positions, over a WebSocket| L[Durable Object: LivePositions]
  L --> D1[(D1: sorties)]
  W --> D1
  W --> R2[(R2: sorties)]
  W -->|sign-in, notifications| ACC[Accounts]
  W -->|busy times, events| G[Google Calendar]
  W -->|files, in someone's name| T[Transfert]
  W -->|people, in someone's name| ACC
  W -->|names of places| M[OpenStreetMap, by Photon]
  B -->|map, once it is opened| GM[Google Maps]
  W -->|cards| RE[Reiya]
  W -->|flags| F[Cloudflare Flagship]
```

## The data

```mermaid
erDiagram
  user ||--o{ sortie : "runs"
  sortie ||--o{ sortie_attendee : "joined by link"
  sortie ||--o{ sortie_subject : "is about"
  sortie ||--o{ sortie_photo : "kept, from before"
  sortie ||--o{ sortie_delivery : "sent with Transfert"
  sortie ||--o{ sortie_calendar : "read for"
  sortie_calendar ||--o{ sortie_busy_time : contains
```

### From when there were photoshoots

A sortie used to be an outing or a photoshoot, which had a photographer, a
client, roles, characters, a public page and a project in Fade. Now there is one
kind. What was stored is kept, except the notes, and nothing new is written to
it:

- `sortie.description` had the notes of a sortie. They are deleted, and the
  column is empty.
- `sortie.kind` and `sortie.status` are kept. `completed` and `delivered` still
  say that a sortie without a date is over.
- `sortie.requested_by` is the one who made it. On a photoshoot it is the client,
  who runs it too.
- `sortie_cast` says who else is on it, and `sortie_photo` which photos its page
  shows.
- Nothing reads `sortie_invite`, `sortie_project`, `sortie_character`,
  `character`, `series` and `photographer_profile`.

## Steps

```mermaid
stateDiagram-v2
  [*] --> planning
  planning --> scheduled: has a date
  scheduled --> over: its date has passed
  scheduled --> scheduled: the date is moved
  over --> scheduled: the date is moved
```

Each comes by itself, so nobody marks a sortie as done.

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

## Files

The files are in Transfert, and `sortie_delivery` only keeps which transfers
belong to a sortie: any number of them. The browser gives each file to Sorties,
which passes it on with the token of the person, so the token never reaches the
page. [Transfert](../transfert/architecture.md#sending-from-another-app) shows
how the permission works.

Sorties asks for what it may do in Transfert, Accounts and Links in a window of
its own, so that the sortie stays open: `src/lib/studio/studio.ts` has one
permission for each, and `/rpc/studio` says whether it was given. Fade opens the
window for Transfert too, when Sorties can't send yet.

A transfer is shown to the others when its last file has arrived. The list is
made for who asks: `membersOf` says who is on the sortie, and nobody else learns
that there are files.

The page shows and saves the files itself. The browser asks Transfert what is
behind the link with `LinkRpcs`, and reads the files from there, so none of them
go through the server of Sorties. Transfert lets the pages of `READING_SITES` do
this. Only a link that got a password afterwards is opened in Transfert.

Files on a sortie are for a few days, so this is the only way to add one. Photos
that a sortie kept itself, in `sortie_photo` and the bucket, are only read.
Everyone on a sortie can send, and takes back only what they sent.

### From another app

An app can send files to a sortie too, with the permission `sorties.files.send`
that the person gives once. It asks `FilesRpcs` at `/rpc/files`, in
`packages/sorties-sdk/src/files.ts`.

```mermaid
sequenceDiagram
  participant B as Browser, in the app
  participant A as Server of the app
  participant S as Sorties
  participant T as Transfert
  A->>S: list
  S-->>A: the sorties that they are on
  A->>S: start: which sortie, which files
  S->>T: make a link, in someone's name
  T-->>S: the link, and a key to fill it
  S-->>B: the same, by way of the app
  B->>T: each file
  A->>S: finish
  S->>S: show the files, tell the others
```

- Sorties makes the link, as it does for files from its own page. So its sender
  can take them back there, and the app needs no permission for Transfert.
- The person has to let Sorties send with Transfert once. Until then `start`
  fails with `NotConnected`, and `filesPath` leads to where they allow it.
- The app chooses the id of the link. Asking twice makes one link, and the
  answer says which files are there already.
- `src/lib/delivery/files-server.ts` answers.

## Where people are

```mermaid
sequenceDiagram
  participant A as Someone who shares
  participant W as Worker
  participant L as LivePositions
  participant B as Everyone who looks
  participant C as Accounts
  B->>W: open a socket for this link
  W->>L: the object of this sortie
  L-->>B: everyone who shares
  A->>L: a position, every two seconds at most
  L-->>B: everyone who shares
  L->>C: tell the others, once
  A--xL: the socket closes
  L-->>B: everyone who still shares
```

- Positions are only in the memory of the object. Nothing writes them down, so
  nothing has to be deleted later.
- Page and object speak Effect RPC (`packages/sorties-sdk/src/live.ts`). The
  pages of another site can't open the socket.
- Closing the socket takes the position away. A connection that is lost never
  says so: that position goes after five minutes. A page sends its own again
  each minute, so that who stands still stays.
- Who only has the link can look. To share, someone has to be on the sortie,
  which is read again after a minute.
- A page is connected only while its map was seen and the tab is in front, or
  while it shares.
- The others are told each time that someone begins to share, and once when that
  person arrives. The page sends when they began with each position. That is part
  of the key of the news, and Accounts leaves out what it was told before. So
  connecting again tells nobody.

## Changes without a connection

`src/lib/changes.ts` lists the changes that can wait on the device. The server
makes the same of each, once or twice, because the page sends it again when the
answer got lost:

- a new sortie brings the end of its own link, which is unique;
- joining or leaving twice is a success;
- the others say what something becomes, so the last one counts.

`src/lib/outbox.ts` sends them. How they wait is in
[`packages/foundation`](https://github.com/shikanime-studio/websites/tree/main/packages/foundation#changes-without-a-connection).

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

An address with `?about=reiya:japan-expo-paris-2027` only fills in the start page
from the card. Nothing is made until someone presses the button.

## Plan from another app

Fade and Reiya plan a sortie in a window of their own, so that nobody has to
leave what they are looking at. Their server asks `PlansRpcs` at `/rpc/plans` of
Sorties, with the permission `sorties.plan` that the person gives once.

- It takes a title, and maybe a thing of the app that asks. Sorties gets the
  card of that thing itself, and takes its days and place from it. The other app
  can't name things that aren't its own.
- The app makes the end of the link, so trying again after a lost answer plans
  no second sortie.
- Someone who never came to Sorties gets the account there that signing in would
  have made. Accounts says who they are, as it does for Transfert.

`src/lib/sortie/plans-server.ts` answers it. The window and the other server are
in `src/planning` of `packages/foundation`, for any app to use.

## Show sorties in another app

An app can show someone's sorties beside the thing they are about.
Reiya does so on a convention. It asks `SortiesRpcs` at `/rpc/sorties` of
Sorties, with the permission `sorties.about.read` that the person gives once.
Sorties answers only with those that the person is on, and only about things of
the app that asks. `src/lib/subject/sorties-server.ts` has it.

To let another app join:

1. Add its id in Accounts to `SubjectAppSchema`, and its name to `subjectApps`,
   in `packages/sdk/src/subjects.ts`.
2. Answer `SubjectRpcs` at `/rpc/subjects` in that app. Reiya does it in
   `src/rpc/subjects.ts`.
3. Add its site to `SUBJECT_SITES` in `src/lib/config.ts` of Sorties, and the
   words of `failed.subjectAway.<id>` for when it does not answer.

## Rights

| Right          | Comes from                                           |
| -------------- | ---------------------------------------------------- |
| Read           | the token of the link, 24 characters                 |
| Take part      | joining by the link                                  |
| Run            | having made it                                       |

`membersOf` and `standingOf` in `src/lib/database.ts` answer who is what.
Accounts says who someone is. Google is only linked to that account, and never
creates one. Reading a calendar and writing an event are two separate
permissions.
