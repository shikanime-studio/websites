---
position: 4
label: Architecture
---

# Boites architecture

Boites is one Worker, with names in a D1 database and contents in an R2
bucket, or in the storage that a person brought.

```mermaid
flowchart LR
  O[Page of Boites] -->|cookie, Effect RPC| B[Worker: boites]
  P[Page of an app] -->|token, Effect RPC| B
  S[Server of an app] -->|token, Effect RPC| B
  B -->|public keys| A[Worker: accounts]
  B --> D[(D1: names)]
  B --> R[(R2: contents)]
```

## Who may ask

Each call carries an access token of Accounts, meant for Boites and with the
permission `boites.files`. It says which app asks, and for whom. Of other sites,
Boites answers only the pages of Fade, Sorties and Transfert.

Its own page makes the same calls, with the cookie of its sign-in in place of a
token. The cookie counts only when the browser says that the call comes from a
page of Boites. It can open the drive of who is signed in, and nothing that an
app keeps for itself. It only hears which apps keep something, and how much.

The browser itself asks for a file at `GET /api/files/<id>`, to save it, or with
`?preview` to show it. That answers a `Range`, so a video can start in the
middle, and never lets a file run as a page.

A call names a box:

| Box                 | Opens for                                   |
| ------------------- | ------------------------------------------- |
| `drive`             | its owner, in every app that they allowed   |
| one that an app made | its owner, in the app that made it         |

An app can also ask in its own name, with the permission `boites.own`, for when
nobody is signed in. It then opens the boxes that it made, whoever they are for,
and no drive. It has to check itself who may see what is in them.

### A pass, for someone else

An app can share a box that it made with people whom Boites does not know. It
asks for a **pass** for the box, in the name of its owner, and hands it to them.
Their browser shows it in place of a token.

- A pass says one box, and whether its holder may `look` or also `change` what is
  in it. It works for ten minutes. The app checks who asks before each one.
- Boites keeps no list of them. It signs each with its own secret, so nobody else
  can write one, and nobody can stretch one.
- The bin, kept versions, other boxes and the drive stay shut. The holder does not
  hear how much room the owner uses.
- What the holder adds takes room of the owner, and what they delete goes to the
  bin of the owner.
- Only an app with a token of the owner gets one. So passes end when the owner
  takes the permission back in Accounts, at most ten minutes later.

A box of someone else is refused like one that does not exist. A box has one
owner, whose room its files take. Boites does not know projects.

## The data

| Table          | Holds                                                   |
| -------------- | ------------------------------------------------------- |
| `person`       | a person, by their id in Accounts, since when they have room, and how many bytes they use |
| `box`          | a box, and the number of its last change                |
| `entry`        | a file or a folder, and which change made it so         |
| `content`      | bytes in the storage, under their id                    |
| `upload`       | a file on its way, or that arrived                      |
| `upload_part`  | a part that has arrived                                 |
| `retention`    | versions that an app wants kept                         |
| `retention_content` | which ones                                              |

The tables of the sign-in are those of
[every app](../databases.md#the-tables-that-every-app-has). `person` is apart
from them: most people in it only come through another app, and never sign in
here.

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
makes no second file, and gives the same answer.
`finish` puts the file in its place in one batch.

## Room

Our own storage has two limits, with an error for each:

- **For each person**, `boxBytes` of the
  [usage plans](https://github.com/shikanime-studio/websites/tree/main/packages/flags),
  which is 1 GiB.
- **For everyone together**, `STUDIO_ROOM_BYTES` in `wrangler.jsonc`, which is
  1 GiB until the old buckets are empty. Without it, nothing new is taken. R2
  is free up to 10 GB for all apps, and bills the rest without a limit.

`begin` takes the room in the statement that checks both, so several files at
once can't share the last of it. The room is given back once the bytes are
erased. So files in the bin count, and versions that are kept too.

`used_bytes` of a person is counted along, in the same batch as what changes it.
Adding up all contents for each new file would read more rows than D1 gives for
free.

### Past what is free

An experiment: who has [credit](../accounts/architecture.md#credit) in Accounts
can keep more than their own free part.

- **Asked late:** `begin` asks Accounts only when a file doesn't fit in what is
  free. The credit has to pay for all that is past it for 30 days. The limit for
  everyone together still counts.
- **Paid by the day:** after the daily clean-up, `chargeRoom` takes a day of what
  each person keeps past the free part. The key of a day makes it count once. A
  file that comes and goes between two of these costs nothing.
- **At zero:** nothing new fits past the free part, and nothing is deleted.
  The studio then pays for what stays.
- **20 people a day:** a Worker of the free plan can ask others 50 things each
  time it runs, so only those who keep the most are asked to pay.
- **When Accounts is away,** there is only the free part, and that day is not
  paid.

## The storages

Contents are in a `Storage`: something that takes a file in parts, gives some of
its bytes, and erases. It knows no folders, people or boxes. The tests in
`storage.spec.ts` hold for each of them, and for one in memory.

| Storage  | Whose            | Parts at once | Who counts the room |
| -------- | ---------------- | ------------- | ------------------- |
| `studio` | ours, in R2      | 3             | Boites              |
| `google` | someone's own    | 1, in order   | Google              |

Each person has one for their new files, in `chosen_storage`. Each content
remembers where it is, so what is in another storage stays there and is still
read. Apps don't see the difference.

In Google Drive, all files are in one folder, Boites, under the names that they
were added with. Google gives the ids there, which are in `storage_name`. If a
person takes the permission back, their files stay in their drive.

A storage that is away stops nobody else. What is to be erased from it waits for
another day.

People connect their Google Drive in the settings. Better Auth keeps the
permission, encrypted, in an `account` row beside that of Accounts. It is for the
files that Boites makes, and no others. Connecting one chooses it for new files.
Disconnecting forgets the permission here only: taking it back at Google would
end it for the other apps of the studio too.

## The page

The page works on the device first, with the parts that `packages/vfs` has for
every app: it shows how the folders looked, then what Boites says. What is added
waits on the device until it is sent, also after the page was closed. Renaming,
moving and the bin go to Boites at once, so they need a connection.

## Keeping a file for another app

A link to a file has to work while its owner goes on changing it, and for guests.
So the app that has the file keeps its revision, and names who may read it:

```mermaid
sequenceDiagram
  participant F as Fade, for a person
  participant B as Boites
  participant T as Transfert, in its own name
  participant G as a guest
  F->>B: keep, with the revisions, reader "transfert"
  F->>T: the box, the revisions, and the id of what is kept
  T->>B: showKept, when a guest opens a file
  B->>T: a pass for what is kept under this id
  T->>G: go to Boites, with the pass in the address
  G->>B: the file
  T->>B: letGo, when the link ends
```

An app that signed the person in can also keep their files in their name, with
itself as the reader. `keep` says how large each revision is.

The bytes go from the storage to the browser of the guest. They don't pass the
app that made the link, and there is no limit to their size. The pass is signed
like [the one for a box](#a-pass-for-someone-else), opens only what is kept under
one id, and ends after ten minutes or once the app lets go. A page that was sent
to this address from another site may read it, as the pass alone opens it.

The reader can do that, read revisions and let go, and nothing else in the box.
Nothing is copied, and the owner's room is used until it lets go.

## What changed

Each change of a box has a number, and an entry has the number of its last one.
A device asks for what came after the number that it knows. Deleted files are
told too, until they are forgotten after 30 days. A device that was away for
longer is told to start again.

## The bin

All that is deleted at once has the number of the same change. So a folder comes
back with what it held then, and what was deleted from it before stays in the
bin. If its name is taken, it gets another one, such as `a (2).jpg`. If its
folder is gone, it goes to the top.

What is in the bin takes room. Erasing it early forgets it before all devices
heard that it was deleted, so those that did not are told to start again.

There is no call to search. The page keeps all names on the device, asks
`changes` for what is new since, and looks through them itself. So a search costs
no request, and works without a connection.

## Erasing

A content goes when no file has it, not even a deleted one, and no app keeps it.
It is marked first, then erased from the storage, and then from the database. Whatever
breaks in between, the next day goes on from there.

Once a day, at 3:17 UTC, Boites also:

- gives up what was begun two days ago and has not arrived,
- forgets what was deleted 30 days ago,
- forgets the uploads that arrived 30 days ago,
- takes a day of what people keep [past what is free](#past-what-is-free).

These times and the other limits are in `src/lib/policy.ts`. See
[Change a limit](./develop.md#change-a-limit).

## What's next

- [API](./api.md)
- [Develop Boites](./develop.md)
- [Databases](../databases.md)
