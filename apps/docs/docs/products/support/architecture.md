---
position: 3
label: Architecture
---

# Support architecture

One Worker serves the pages, the API and the call that the pages of other apps
make.

```mermaid
flowchart LR
  O[Page of another app] -->|sendFeedback| W[Worker: support]
  B[Browser] -->|Effect RPC| W
  W --> D[(D1: support)]
  W -->|sign-in| A[Accounts]
  W -->|roles, news| A
```

## The way of a ticket

```mermaid
sequenceDiagram
  participant P as Page of an app
  participant S as Support
  participant A as Accounts
  participant H as Helper
  P->>A: introduce me to Support
  A-->>P: who they are, signed
  P->>S: the message, the app, and that
  S->>S: check the limits, open a ticket
  S-->>P: where the ticket is
  S->>A: whom does their role let treat tickets? tell them
  H->>S: open it, and answer
  S->>A: may this one treat tickets?
  S->>A: tell who wrote it
```

- `/rpc/feedback` is open to anyone, and to the pages of the studio only:
  `forStudioPages` in `packages/foundation` checks where a request comes from.
- It never believes a page about who is there. Another app's page brings
  [an introduction](../accounts/architecture.md#introducing-someone-to-another-app)
  from Accounts, and Support's own page its session. With neither, the ticket is
  a stranger's, with an email address if they left one.
- An introduction that doesn't hold is refused, and nothing is kept.
- Who wrote a ticket and a helper use the same calls. `as` says for which
  side, and the server checks that side.
- The first message has the id of its ticket. Its first line is the title.

## Who may read it

Accounts keeps the [roles](../accounts/architecture.md#in-an-apps-own-name), and
which of them have the right `ticket:treat`. Support knows neither. It asks
Accounts on every request, in its own name, with the permission
`accounts.roles.read`. Who loses the role can't read anything from then on. When
Accounts doesn't answer, nobody can, and the page says so.

Who wrote a ticket reads that one, by their id in Accounts. For everyone else it
doesn't exist.

## States

```mermaid
stateDiagram-v2
  [*] --> open
  open --> answered: a helper answers
  answered --> open: the person writes
  open --> closed: either side
  answered --> closed: either side
  closed --> open: either side, or by writing
```

## The data

| Column of `ticket`   | Holds                                                 |
| -------------------- | ----------------------------------------------------- |
| `sent_from`          | the app that it is about, or `support` for the studio |
| `writer_account_id`  | who wrote it, by their id in Accounts, or nothing     |
| `writer_name`        | their name then                                       |
| `reply_email`        | where to answer someone without an account            |
| `state`              | `open`, `answered` or `closed`                        |
| `helper_account_id`  | who looks after it, or nothing                        |
| `helper_name`        | their name then                                       |
| `opened_at`          | when                                                  |
| `changed_at`         | when something was last written, or its state changed |

`ticket_message` has a row for each message: which side wrote it, under which
name, what, and when.

What didn't change for a year is erased when the next ticket is opened. The other
tables are those of the [sign-in](../databases.md).

## Limits

`FEEDBACK_PACE` stops one address after 5 new tickets in a minute, and one person
after 5 messages. The address isn't kept. The 100 new tickets in a day are counted
in the table, for everyone together, so that nobody can fill the database. Who is
stopped reads why, and keeps what they wrote. The numbers are the usual ones: see
[Change a limit](./develop.md#change-a-limit).
