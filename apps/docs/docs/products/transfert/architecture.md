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

Everyone together has a limit too: the bucket is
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
| `transfer_file`      | a file behind it: its position, name and size, and where its content is: our own bucket, or the sender's Boites |
| `boites_keep`        | what Boites keeps for a link: the box, and the id to let go of it with |
| `transfer_recipient` | who a link was emailed to, and how that went                                                                                                                       |
| `transfer_handle` | whose handle a link was sent to, and how that went |
| `file_request`       | a link where others send files: who asks, what for, a message, and when it ends                                                                                    |
| `received_transfer`  | that a transfer came by a request: which one, what the sender calls themselves, and when it was whole                                                              |
| `sent_email`         | which emails and news of links went out in the last 30 days, without an address: see `packages/email`                                                                                |

The other tables belong to better-auth.

## Sending a link to people

An address is an email address, or a handle with an `@` before it. Both go after
the files, so nobody opens a link that is not whole. An email address gets an
email of its own, through `@shikanime-studio/email`. For a handle, Transfert
calls `tellHolder` of [Accounts](../accounts/architecture.md#notifications),
which puts the link in the bell of that person. Transfert never learns who they
are. What happened to each address is kept, and one that fails holds up neither
the others nor the link:

| Outcome       | Why                                                                                                                 |
| ------------- | ------------------------------------------------------------------------------------------------------------------- |
| `waiting`     | nobody tried, or the answer got lost                                                                                |
| `sent`        | the service took it, which doesn't say that it arrived                                                              |
| `refused` | the address takes nothing from us, or the person turned off the news of Transfert |
| `nobody` | nobody has this handle |
| `tooMany` | the sender had 50 in 24 hours, emails and handles together |
| `unreachable` | the service is on its free plan, which only reaches addresses that are confirmed in the studio's Cloudflare account |
| `unavailable` | the service, or Accounts, did not answer |

Neither ever has the password of the link, and both say who had it sent. Only the
email has the address of the sender.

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

What they choose stays there, and the link points to it. Nothing is copied or
uploaded, so such a file has no limit to its size, and takes no room here.

```mermaid
sequenceDiagram
  participant P as Page
  participant T as Transfert's server
  participant B as Boites
  participant G as Who has the link
  P->>T: name, size and revision
  T->>T: write the link and what it asks Boites to keep
  T->>B: keep these revisions, for the person
  B-->>T: how large each is
  T-->>P: the link
  G->>T: open a file
  T->>B: showKept, in its own name
  B-->>T: a pass for some minutes
  T-->>G: go to Boites, with the pass
  G->>B: the file, or a part of it
```

- **Boites decides whose files they are.** The server asks with the token of the
  person, so naming the revision of someone else gives nothing.
- **The link gives the files as they were.** A revision never changes, and stays
  when the file is changed or deleted. It takes the sender's room in Boites until
  the link ends.
- **What is kept is written down first.** `boites_keep` goes only after Boites let
  go. While Boites is away, a link that is over stays as a row that nobody can
  open, and the next clean-up asks again.
- **A zip is made here**, so it has a limit: 100 MiB, and 40 files from Boites.
  Past that, the files are saved one by one.

### Large files of the device

What is chosen on the device and is more than 100 MiB together goes the same way.
The page puts it in a folder of the sender's Boites, makes the link, and erases
the folder, also when the link could not be made. Boites then has the files for
the link alone, and frees their room once it ends. They go at once or not at all,
as the browser may have no room to keep them until there is a connection. See
`src/lib/boites/passing.ts`.

Letting go and showing files are asked in the name of Transfert itself, with the
permission `boites.own`.

## Expiry

Every read checks `expires_at`, so an expired link stops at once. The rows and
the contents are deleted later, when someone creates the next transfer. There is
no scheduled job.
