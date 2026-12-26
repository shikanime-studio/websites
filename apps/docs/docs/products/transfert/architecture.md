---
sidebar_position: 3
sidebar_label: Architecture
---

# Transfert: architecture

One Worker serves the page and the API. D1 knows the files, and R2 holds them.

```mermaid
flowchart LR
  SENDER[Sender] -->|signed in| W[Worker]
  RECEIVER[Receiver] -->|link| W
  W -->|names, sizes, dates, downloads| D1[(D1: transfert)]
  W -->|contents| R2[(R2: transfert)]
  W -->|who is it| ACC[Accounts Center]
```

## Sending

```mermaid
sequenceDiagram
  participant P as Page
  participant W as Worker
  participant D as D1
  participant R as R2
  P->>W: names and sizes
  W->>D: delete what expired
  W->>R: delete its contents
  W->>D: check the quota, add one row per file
  W-->>P: /t/id
  loop each file, one after the other
    P->>W: content
    W->>W: right owner, right size?
    W->>R: store
  end
```

The rows are written first, so the quota holds before anything is uploaded, and
the size of each file must be the one that was announced.

## The data

| Column                       | Holds                                               |
| ---------------------------- | --------------------------------------------------- |
| `id`                         | `<transfer>/<position>`: the files of a link share the first part |
| `filename`, `size`, `position` | what the sender chose                             |
| `object_key`                 | where the content is in R2                          |
| `user_id`                    | who sent it                                         |
| `downloads`, `download_seen` | how many, and how many the sender has seen          |
| `created_at`, `expires_at`   | seven days apart                                    |

There is no table for transfers: a transfer is the rows that share an id. The
other tables belong to better-auth.

## The link is the key

The id is 20 characters from a cryptographic source. Knowing it is all it takes
to read the files, so it is never listed to anyone but the sender.

A file on the page comes from a stranger. It is sent with its type fixed
(`nosniff`), web pages as plain text, and with a policy that lets nothing run.

## Expiry

Every read checks `expires_at`, so an expired link stops at once. The rows and
the contents are deleted later, when someone creates the next transfer. There is
no scheduled job.
