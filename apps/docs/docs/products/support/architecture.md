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

## The way of feedback

```mermaid
sequenceDiagram
  participant P as Page of an app
  participant S as Support
  participant A as Accounts
  participant M as Admin
  P->>S: the message, the app, an email address if given
  S->>S: check the limits, keep it
  S-->>P: thank you
  S->>A: who are the admins?
  S->>A: tell them that there is feedback
  A-->>M: one line in the bell
  M->>S: open the inbox
  S->>A: is this one an admin?
  S-->>M: the list
```

- `/rpc/feedback` is open to anyone, and to the pages of the studio only:
  `forStudioPages` in `packages/foundation` checks where a request comes from. It
  reads no cookie, so what is sent is never tied to an account.
- The email address is filled in for who is signed in, and they can remove it.
- The line in the bell is the same one each time, so ten messages are still one
  line. When telling fails, the message is kept anyway.

## Who may read it

Accounts keeps the [roles](../accounts/architecture.md#in-an-apps-own-name).
Support keeps none. It asks Accounts on every request what someone is, in its
own name, with the permission `accounts.roles.read`. Who stops being an admin can't
read anything from then on. When Accounts doesn't answer, nobody can, and the
page says so.

## The data

| Column        | Holds                                              |
| ------------- | -------------------------------------------------- |
| `sent_from`   | the app that it is about, or `support` for the studio |
| `message`     | what was written                                   |
| `reply_email` | where to answer, or nothing                        |
| `sent_at`     | when                                               |
| `done_at`     | when an admin marked it as done, or nothing        |

What is older than a year is erased when the next message comes. The other
tables are those of the [sign-in](../databases.md).

## Limits

`FEEDBACK_PACE` stops one address after 5 messages in a minute. The address isn't
kept. The 100 messages in a day are counted in the table, for everyone together,
so that nobody can fill the database. Who is stopped reads why, and keeps what
they wrote.
