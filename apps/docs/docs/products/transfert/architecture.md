---
position: 4
label: Architecture
---

# Transfert architecture

One Worker serves the page and the API. D1 knows the files, and R2 holds them.

```mermaid
flowchart LR
  SENDER[Sender] -->|signed in| W[Worker]
  RECEIVER[Receiver] -->|link| W
  W -->|names, sizes, dates, downloads| D1[(D1: transfert)]
  W -->|contents| R2[(R2: transfert)]
  W -->|who is it, first download| ACC[Accounts]
```

## Sending

```mermaid
sequenceDiagram
  participant P as Page
  participant W as Worker
  participant D as D1
  participant R as R2
  P->>P: keep the files on the device
  P->>W: an id, names and sizes
  W->>D: delete what expired
  W->>R: delete its contents
  W->>D: check the quota, add the link and its files
  W-->>P: /t/id, and which contents are there
  loop each file that is not, one after the other
    P->>W: content
    W->>W: right owner, right size?
    W->>R: store
  end
  P->>P: erase them from the device
```

Everyone together has a limit too, for links and drives in one: the bucket is
free up to 10 GB, and nothing at Cloudflare stops it there. It is read before
the row is written, so requests at the same moment can go a little past it.

The rows are written first, so the quota holds before anything is uploaded, and
the size of each file must be the one that was announced.

Without an answer the page tries again later, so the server may be asked twice.
The page makes the id, so both times it is the same link. The second time the
server says which contents it has, and only the others are sent. An id that has
other files behind it, or another sender, is refused.

What waits is in two places on the device. The list, with names and sizes, is
the outbox that every app shares, which decides when to send. The contents are
in an IndexedDB database of their own, `transfert-waiting`, under the same id.

## Sending from another app

```mermaid
sequenceDiagram
  participant S as Sorties
  participant A as Accounts
  participant T as Transfert
  S->>A: may I send with Transfert for this person?
  A->>A: the person allows it, once
  A-->>S: token, only for Transfert, 10 minutes
  S->>T: open: title, names and sizes
  T->>A: which keys sign your tokens?
  T->>T: is the token whole, for me, and does it allow this?
  T-->>S: id, when it ends
  loop each file
    S->>T: content
  end
```

The person is found by their account at Accounts. Who never opened Transfert
gets an account there, the same as if they had signed in.

A browser that puts contents here gets an upload key. It is signed with the
server's secret for one link, and opens nothing else: it reads no file and makes
no link.

## Files from an app in the same browser

Fade has the files in the browser, and the person is there to send them. So it
hands them over to Transfert's own page, and nothing goes by a server until they
press **Get a link**. It takes no permission: the person sends them here
themselves.

```mermaid
sequenceDiagram
  participant F as Fade's page
  participant H as Transfert out of sight
  participant T as Transfert's page
  F->>H: opens /handover in a hidden frame
  H-->>F: a port, for Fade's address alone
  F->>F: draws each photo
  F->>H: keep: files, title, message, the way back
  H->>H: keeps them on the device
  F->>T: goes to /?handover=id
  T->>T: files, title and message are in place
  Note over T: the person sends them, as any others
  T->>F: opens /handed-over in a hidden frame
  F->>H: became: what is there now?
  H-->>F: sent, with the id and the end of the link
```

- The calls are Effect RPC over the port of a `MessageChannel`. The contract is
  `packages/transfert-sdk/src/handover.ts`, and both ends are in
  [`packages/foundation`](https://github.com/shikanime-studio/websites/tree/main/packages/foundation#sending-files-with-a-link).
- The browser gives the port only to a page at the address of the app, and
  `frame-ancestors` lets no other site open the page.
- The files are in IndexedDB, in `transfert-handover`. The address has only an
  id, which opens nothing on another device. So it all survives signing in and
  loading the page again.
- What nobody sends goes after a day. Once sent, the files go and the id of the
  transfer stays, for the app to ask. Signing out erases both.
- The app hears of a link without anyone going back, and asks again each time it
  opens until it knows.

## The data

| Table                | Holds                                                                                                                                                              |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `transfer`           | a link: who sent it and with which app, its name, message, password as a hash, downloads, how many of those the sender has seen, when it was made and when it ends |
| `transfer_file`      | a file behind it: its position, name, size, and where its content is in R2                                                                                         |
| `transfer_recipient` | who a link was emailed to, and how that went                                                                                                                       |
| `file_request`       | a link where others send files: who asks, what for, a message, and when it ends                                                                                    |
| `received_transfer`  | that a transfer came by a request: which one, what the sender calls themselves, and when it was whole                                                              |
| `sent_email`         | which emails went out in the last 30 days, without an address: see `packages/email`                                                                                |

The other tables belong to better-auth and to the drive.

## Emailing a link

The emails go after the files, so nobody opens a link that is not whole. Each
person gets one of their own, through `@shikanime-studio/email`. What happened to
each address is kept, and one that fails holds up neither the others nor the
link:

| Outcome       | Why                                                                                                                 |
| ------------- | ------------------------------------------------------------------------------------------------------------------- |
| `waiting`     | nobody tried, or the answer got lost                                                                                |
| `sent`        | the service took it, which doesn't say that it arrived                                                              |
| `refused`     | the address takes nothing from us                                                                                   |
| `tooMany`     | the sender had 50 in 24 hours                                                                                       |
| `unreachable` | the service is on its free plan, which only reaches addresses that are confirmed in the studio's Cloudflare account |
| `unavailable` | the service did not answer                                                                                          |

An email never has the password of the link, and says who had it sent.

## Asking others for files

What comes by a request is a transfer of who asked, so it takes their room and is
opened, listed and deleted like any other. `received_transfer` says that someone
else sent it, and changes who may do what:

- **Only who asked can open it.** The sender knows the id, and could pass it on
  otherwise: anyone could give out files in someone else's name and room.
- **It shows once it is whole.** The page calls `finish` with the upload key when
  the last file is there. The server looks for each file itself, tells who asked,
  and takes no more changes.
- **What is never finished ends after a day**, and gives the room back.
- **An id that is there already is refused**, unless it came by the same request.
  So nobody gets a key to the links that someone made.

The calls are Effect RPC at `/rpc/requests`, in
`packages/transfert-sdk/src/requests.ts`. A page
puts the contents at the same address as the other apps, with the same kind of
key.

## The link is the key

The id is 20 characters from a cryptographic source, on the device or on the
server. Knowing it is all it takes
to read the files, so it is never listed to anyone but the sender.

A link can have a password as well. Who gives the right one gets a cookie that
only the server can make: a signature over the id and the hash of the password.
So each picture and each download is let through without a table of who came by,
and a new password makes the old cookies worthless. Without the cookie the server
says that the link is locked, and nothing of its files.

A file on the page comes from a stranger. It is sent with its type fixed
(`nosniff`), web pages as plain text, and with a policy that lets nothing run.

## Files from Boites

Someone can send files that they keep in [Boites](../boites/index.md). They let
Transfert open them, with the permission `boites.files` of Accounts. The page
asks its server at `/rpc/boites` for a token, which counts for Boites only and for
some minutes, and then asks Boites itself. The window where someone allows it is
the page `/boites`. Fade does the same, with the same parts: they are in
`src/boites` of `packages/foundation`.

What they choose comes to the page and goes on as a file of the device would. So
the link has a copy, which ends with the link, and Boites never hears of it.

## The drive

Files that stay, for who [chose where to keep them](#where-the-contents-are).
Fade is to keep photos and
their edits in it, so a request can come from Fade's own site, with the cookie
of the session. Pages of any other site are refused before anything is read.

A file is a row in `drive_entry` that points at a content in R2. A content is
written once, under the id of its upload, and never changed. A new content is
uploaded beside the old one, and one statement makes the row point at it. So a
reader sees the old file or the new one, never a half of each.

```mermaid
sequenceDiagram
  participant F as Fade
  participant W as Worker
  participant D as D1
  participant R as R2
  F->>W: begin: name, size, revision it was made from
  W->>D: is there room? reserve it
  loop parts of 8 MiB, three at once
    F->>W: part
    W->>R: store
  end
  F->>W: finish
  W->>D: still that revision? point at the new content
  W->>R: delete the old content
```

When two devices write the same file, the first wins. The second is told that
the file changed, and can put both together.

| Table          | Holds                                                                         |
| -------------- | ----------------------------------------------------------------------------- |
| `drive_entry`  | files and folders: owner, project, who added it, folder, name, size, revision |
| `drive_upload` | contents on their way, which count as used                                    |
| `drive_part`   | the parts that have arrived                                                   |
| `drive_home`   | the folders at the top of someone's Google Drive                              |

A deleted file keeps its room for 30 days. After that it goes, with uploads
given up for two days, when the same person adds something.

A link to files of the drive has copies of them. So a link stays as it was sent,
and one that expires takes nothing out of the drive.

### On the device first

The page asks `lib/drive/near-drive.ts`, which puts what this browser has in
front of the drive, with `openNear` of `@shikanime-studio/vfs`:

| Place in the browser's own storage | Holds                                           |
| ---------------------------------- | ----------------------------------------------- |
| `drive-lists-…`                    | how folders were last seen                      |
| `drive-copies-…`                   | files that were kept, up to 4 GB for each drive |
| `drive-outbox-…`                   | files and folders that wait for the drive       |

Each name ends in who is signed in and the project, so two people who share a
browser don't see each other's. Before anything is sent, the server is asked who
is signed in, and it only goes when that is who added it.

A new file is always in the outbox first, also with a connection. `driveOutbox`
has the shape of the outbox that every app shares, so the same code decides when
to send, and says when the drive refuses. A drive that answers with a no loses
its lists and copies here. What waits stays until it is given up.

A file that waited keeps its id on the page once it has arrived. Addresses and
links need the one that the server knows, which is `there`.

### Where the contents are

The names, the folders and the rules are always in D1. The contents are in R2
for people in `DRIVE_OWNERS`, or in the person's own Google Drive once they
connect it. Each file says where it is: with a `google_id` it is in Google Drive,
and without one in R2. So connecting a Google Drive moves nothing.

```mermaid
sequenceDiagram
  participant P as Page, or Fade
  participant W as Worker
  participant D as D1
  participant R as R2
  participant G as Google Drive of the owner
  P->>W: parts of 8 MiB
  W->>R: store
  P->>W: finish
  W->>G: reserve an id
  W->>D: keep it with the upload
  W->>G: make the folders that are missing
  W->>G: the whole content, straight from R2
  W->>D: point at it
  W->>R: delete it
  P->>W: read
  W->>D: may they?
  W->>G: with the owner's permission
  G-->>P: through the Worker
```

- **Only the server asks Google**, with the permission of the owner, after it
  checked who asks. Google gives an app access per person and per file, so the
  people of a project could not open the files themselves, even in this app.
- **The permission is `drive.file`**: the files that Transfert made, and nothing
  else. Better Auth keeps it encrypted in `account`, and renews it.
- **The id is kept before the file is sent.** Google refuses a second file of the
  same id, so an upload that is tried again is still one file.
- **A new content is a new file in Google Drive**, and the old one goes to the
  bin, as in R2. So a reader never sees a half of each.
- **The folders are made for the first file in them**, and again when their owner
  put them in the bin. A folder that a guest deletes stays there, empty for all
  that Transfert knows, as the owner may keep something else in it.
- **Google Drive is not read back.** What is renamed or moved there keeps its
  name and place here, and what is deleted there no longer opens.
- **Disconnecting forgets the permission here only.** Taking it back at Google
  would end what the studio's other apps were allowed as well.

## The folders of projects

The folder of a project is a drive too, with the same API at another address:
`/projects/<id>/api/drive` in place of `/api/drive`. So whatever opens a drive,
such as Fade, can open one.

```mermaid
sequenceDiagram
  participant P as Page, or Fade
  participant T as Transfert
  participant A as Fade, on its server
  P->>T: list the folder of this project
  opt not asked in the last 30 seconds
    T->>A: which projects is this person in, as what?
  end
  T->>T: in it? does the owner have a drive?
  T-->>P: its files, or 403
```

- The files are rows of the owner, whose room they take, with the project and who
  added them. Every statement names both the owner and the project, so neither
  the owner's drive nor another project can be reached from one.
- An answer of Fade counts for 30 seconds, as every photo on a page is a
  request. When Fade does not answer, nobody gets in.
- Fade does not tell when a project was deleted. Transfert finds out when the
  owner lists their projects, and then deletes the files, which are kept for 30
  days like any other.

## Expiry

Every read checks `expires_at`, so an expired link stops at once. The rows and
the contents are deleted later, when someone creates the next transfer. There is
no scheduled job.
