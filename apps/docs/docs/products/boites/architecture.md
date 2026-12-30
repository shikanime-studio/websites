---
sidebar_position: 4
sidebar_label: Architecture
---

# Boites architecture

Boites is one Worker, with names in a D1 database and contents in an R2 bucket.

```mermaid
flowchart LR
  P[Page of an app] -->|token, Effect RPC| B[Worker: boites]
  S[Server of an app] -->|token, Effect RPC| B
  B -->|public keys| A[Worker: accounts]
  B --> D[(D1: names)]
  B --> R[(R2: contents)]
```

## Who may ask

Each call carries an access token of Accounts, meant for Boites and with the
permission `boites.files`. It says which app asks, and for whom. Boites reads no
cookie, and answers only the pages of Fade, Sorties and Transfert.

A call names a box:

| Box                 | Opens for                                   |
| ------------------- | ------------------------------------------- |
| `drive`             | its owner, in every app that they allowed   |
| one that an app made | its owner, in the app that made it         |

A box of someone else is refused like one that does not exist. A box has one
owner, whose room its files take. Boites does not know projects.

## The data

| Table          | Holds                                                   |
| -------------- | ------------------------------------------------------- |
| `user`         | a person, by their id in Accounts, and since when they have room |
| `box`          | a box, and the number of its last change                |
| `entry`        | a file or a folder, and which change made it so         |
| `content`      | bytes in R2, under `contents/` and their id             |
| `upload`       | a file on its way, or that arrived                      |
| `upload_part`  | a part that has arrived                                 |
| `retention`    | versions that an app wants kept                         |
| `retention_content` | which ones                                              |

A content is written once and never changed. Its id is the revision of the file
that has it.

## Sending a file

```mermaid
sequenceDiagram
  participant A as App
  participant B as Boites
  A->>B: begin, with an id that the app chose
  B-->>A: which parts are here already
  A->>B: fill, for each part of 8 MiB
  A->>B: finish
  B-->>A: the file
```

The app chose the id, so each call can be sent again when no answer came: it
makes no second file, and gives the same answer. `begin` reserves the room, in
the statement that checks the quota, so several files at once can't go over it.
`finish` puts the file in its place in one batch.

## What changed

Each change of a box has a number, and an entry has the number of its last one.
A device asks for what came after the number that it knows. Deleted files are
told too, until they are forgotten after 30 days. A device that was away for
longer is told to start again.

## Erasing

A content goes when no file has it, not even a deleted one, and no app keeps it.
It is marked first, then erased from R2, and then from the database. Whatever
breaks in between, the next day goes on from there.

Once a day, at 3:17 UTC, Boites also:

- gives up what was begun two days ago and has not arrived,
- forgets what was deleted 30 days ago,
- forgets the uploads that arrived 30 days ago.

## What's next

- [API](./api.md)
- [Develop Boites](./develop.md)
- [Databases](../databases.md)
