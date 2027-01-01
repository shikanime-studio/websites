---
position: 3
label: API
---

# Transfert API

Transfert has two groups of requests: transfers, and sending for another studio
app. The contract of the first is
[`packages/transfert-sdk`](../../../../../packages/transfert-sdk/README.md).

## Transfers

The calls are Effect RPC at `/rpc`:

| Call | Who | What it does |
| --- | --- | --- |
| `createTransfer` | signed in | reserves the files, with what is said of them, answers the link |
| `listMyTransfers` | signed in | your live links |
| `getTransferMeta` | the link | `open` with its files, `locked`, `private` or `gone` |
| `unlockTransfer` | the link | takes the password, answers a cookie |
| `emailTransfer` | its owner | sends the link to 20 email addresses or handles at most, answers how each went |
| `changeTransfer` | its owner | changes the name, message, password or end |
| `markSeen` | signed in | clears the "new" marks |
| `revokeTransfer` | its owner | deletes the files |

The contents of files are too large for a call, and have requests of their own:

| Request | Who | What it does |
| --- | --- | --- |
| `POST /api/t/:id/:n` | its owner | the content of file `n` |
| `GET /api/t/:id/:n` | the link | one file. Takes `Range` |
| `GET /api/t/:id` | the link | all the files, as a zip |
| `POST /rpc/links` | the link | its name and files, for the pages of Fade and Sorties |

`?preview` on a file shows it on the page instead of saving it, and is not
counted as a download.

The files of a link with a password answer 403 to who has no cookie from
`unlockTransfer`. Its owner needs none. `unlockTransfer` answers
`WrongPassword`, and `TooFast` after ten tries in a minute from one address.

`createTransfer` answers `TransferRefused` with a reason for what can't be sent,
and `TooFast` when the same person made 30 links in the last minute.

Every request below `/api` and `/rpc` counts for the limit that all apps have:
600 a minute for each person, and 200 for each address of who is not signed in.
Past it the answer is a 429, and `Retry-After` says when to try again.

## Request files

The calls are Effect RPC at `/rpc/requests`:

| Call     | Who       | What it does                                                                      |
| -------- | --------- | --------------------------------------------------------------------------------- |
| `make`   | signed in | takes what the files are for, a message and an end, answers the id of the request |
| `mine`   | signed in | your open requests, and what came by any                                          |
| `close`  | signed in | takes no more files. What came stays                                              |
| `look`   | the link  | who asks, and what for                                                            |
| `answer` | the link  | makes room for files, answers a key to upload with                                |
| `finish` | the key   | says that all of them are there                                                   |

The contents go to `PUT /api/sending/transfers/:id/:n` with the key, as below.

## Send for another studio app

An app sends in someone's name with an access token of Accounts, meant for
Transfert and with the scope `transfert.send`. The contract is
`@shikanime-studio/transfert-sdk/sending`.

The calls are Effect RPC at `/rpc/sending`:

| Call     | What it does                                                                                                                                                      |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `open`   | takes the files' names and sizes, the name of the link and what else is said of it. Answers its id, when it ends, a key to upload with, and which files are there |
| `email`  | takes the id and addresses, which are email addresses or handles such as `@mika`, answers how it went for each                                                                                                          |
| `revoke` | deletes the files                                                                                                                                                 |

`open` takes an id that the app made too. Asking again with the same one goes on
with the same link, and fails with `OtherFiles` if the files are not the same.

The content of file `n` goes to `PUT /api/sending/transfers/:id/:n`, as a plain
stream: a call is read whole before it is answered, and a file may not fit in
memory. The bearer token is that of the app, or the key from `open`. The key only
puts files behind that link, so a browser can hold it, on any site.

`open` fails with `NoRoom` when the person has no room left, and with `TooFast`
when 30 were made for them in the last minute. `email` fails with `LinkGone` when
the link was revoked or is over.

An app reaches only the transfers that it opened, for the person who allowed it.
Any other one is answered like one that does not exist.

To see how the permission works, read
[Sending from another app](./architecture.md#sending-from-another-app).
