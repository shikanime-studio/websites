---
position: 1
label: Architecture
---

# Links architecture

One Worker serves the pages and the API. It asks Accounts whose a handle is, and
Sorties what the link of a sortie opens.

```mermaid
flowchart LR
  B[Browser] -->|Effect RPC| W[Worker: links]
  W --> D[(D1: links)]
  W -->|sign-in, handles| A[Accounts]
  W -->|invitations| S[Sorties]
  B -->|a new handle| A
  SW[Server of Sorties] -->|"/rpc/sorties"| W
```

## Whose page it is

Accounts keeps the handles. `/<handle>` asks it who has that one, in the name of
Links itself, as whoever opens a page may be a stranger. A handle that goes to
someone else takes the address with it.

Someone who has none chooses it on their page. The browser asks Accounts itself,
at `/rpc/own-handle`, with the cookies of Accounts.

Links keeps a copy of the handle of whoever opens their own page. It is only
used while Accounts doesn't answer.

A page is there once it has a link that others may see. Before that, and for a
handle that nobody has, the page in `src/lib/profiles.ts` with that name is
shown, or none.

## A sortie on a page

```mermaid
sequenceDiagram
  participant P as Server of Sorties
  participant L as Links
  participant S as Sorties
  P->>L: show this sortie, with a token from Accounts
  L->>S: what does this link open?
  S-->>L: title, date, when it is over
  L->>L: keep the link, and that
```

- Any link to `/s/<token>` of Sorties is one, also when it is pasted.
- Sorties shows one with the permission `links.sorties.show`, which the person
  gives once, in a window of Sorties. Links needs none in Sorties: who has the
  link can open the sortie anyway.
- `/rpc/invitations` of Sorties gives neither the place nor the people.
- What Sorties said is asked again once it is 5 minutes old and someone opens
  the page. While Sorties is away, the page shows what it said last.
- A sortie that is over stays in the table. Only who made the page sees it.

## The QR code

It is made on the device, without a library: `src/lib/qr-code`. It is a code of
ISO/IEC 18004 in versions 1 to 10, for text as bytes, at level M. A test
compares one with what another program draws, and checks that each block of any
code can be put right. It is always dark on light, as not every camera reads the
reverse.

## The data

| Table              | Holds                                                     |
| ------------------ | --------------------------------------------------------- |
| `page`             | the words about someone, and the copy of their handle     |
| `page_link`        | a link: its address, its name, and its place on the page  |
| `page_link_sortie` | what Sorties says of a link that opens a sortie, and when |

The other tables are those of the [sign-in](../databases.md).

## What strangers can write

Links that people add are `nofollow ugc noopener`, and their pages are hidden from
search engines. An address has to be on the web, `http` or `https`, and has no
name or password in it.
