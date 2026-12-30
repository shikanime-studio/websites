---
sidebar_position: 3
sidebar_label: API
---

# Transfert API

Transfert has five groups of requests: transfers, sending for another studio
app, the drive, the folders of projects, and where files are kept. The contract
of the first is
[`src/rpc/contract.ts`](https://github.com/shikanime-studio/websites/blob/main/apps/transfert/src/rpc/contract.ts).

## Transfers

| Request                          | Who       | What it does                                                    |
| -------------------------------- | --------- | --------------------------------------------------------------- |
| `GET /api/session`               | anyone    | who is signed in, or `null`                                     |
| `POST /api/transfers`            | signed in | reserves the files, with what is said of them, answers the link |
| `GET /api/transfers`             | signed in | your live links                                                 |
| `GET /api/transfers/:id/meta`    | the link  | `open` with its files, `locked` or `gone`                       |
| `POST /api/transfers/:id/unlock` | the link  | takes the password, answers a cookie                            |
| `POST /api/transfers/:id/emails` | its owner | emails the link to 20 addresses at most, answers how each went  |
| `PATCH /api/transfers/:id`       | its owner | changes the name, message, password or end                      |
| `POST /api/transfers/mark-seen`  | signed in | clears the "new" marks                                          |
| `DELETE /api/transfers/:id`      | its owner | deletes the files                                               |
| `POST /api/t/:id/:n`             | its owner | the content of file `n`                                         |
| `GET /api/t/:id/:n`              | the link  | one file. Takes `Range`                                         |
| `POST /rpc/links`                | the link  | its name and files, for the pages of Fade                       |
| `GET /api/t/:id`                 | the link  | all the files, as a zip                                         |

`?preview` on a file shows it on the page instead of saving it, and is not
counted as a download.

A link with a password answers 403 to who has no cookie from `unlock`. Its owner
needs none. `unlock` answers 403 to a wrong password, and 429 after ten tries in
a minute from one address.

`POST /api/transfers` answers 409 with a reason for what can't be sent, and 429
when the same person made 30 links in the last minute.

Every request below `/api` counts for the limit that all apps have: 600 a minute
for each person, and 200 for each address of who is not signed in. Past it the
answer is a 429, and `Retry-After` says when to try again.

## Ask for files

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
`@shikanime-studio/sdk/sending`.

The calls are Effect RPC at `/rpc/sending`:

| Call     | What it does                                                                                                                                                      |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `open`   | takes the files' names and sizes, the name of the link and what else is said of it. Answers its id, when it ends, a key to upload with, and which files are there |
| `email`  | takes the id and addresses, answers how it went for each                                                                                                          |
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

## Drive

For people who connected a Google Drive or are in `DRIVE_OWNERS`, and only for
their own files. Everyone else gets 403, and someone else's file is answered
like one that does not exist. The page and programs use it through `layerDrive`
of `@shikanime-studio/vfs/drive`, which holds the contract too.

| Request under `/api/drive` | What it does                                |
| -------------------------- | ------------------------------------------- |
| `GET /usage`               | bytes used, the limit or `null`, and whose  |
| `GET /folders/:id`         | what a folder holds. The top one is `root`  |
| `POST /folders/:id`        | makes a folder in it                        |
| `GET /entries/:id`         | one file or folder                          |
| `DELETE /entries/:id`      | deletes it, with all it holds               |
| `GET /entries/:id/content` | the content, or `offset` and `length` of it |
| `GET /entries/:id/file`    | the same for a browser. `Range`, `?preview` |
| `POST /uploads`            | begins a new file, or a new content of one  |
| `PUT /uploads/:id/:part`   | 8 MiB of it, or what is left                |
| `POST /uploads/:id`        | puts it in place                            |
| `DELETE /uploads/:id`      | gives it up                                 |
| `POST /links`              | copies up to 50 files behind a link         |

## The folders of projects

`GET /api/projects` lists those that someone can open. It answers 409 until they
let Transfert see their projects. The folder of one has all requests of the drive
but `POST /links`, under `/projects/:project/api/drive`. An entry says `isLocked`
when who asks can't change it.

Pages of Sorties may use these, and not someone's own drive. An app sends people
who have yet to let Transfert see their projects to `/projects?from=<its page>`,
which leads back to Fade or Sorties, and to no other site.

In a program that is `projectFolders()`, and `layerDrive({ project })`. To see
who may open a folder, read
[The folders of projects](./architecture.md#the-folders-of-projects).

## Where files are kept

| Request                      | Who       | What it does                                                                           |
| ---------------------------- | --------- | -------------------------------------------------------------------------------------- |
| `GET /api/storage`           | signed in | `google`: `unavailable`, `none`, `connected` or `lost`, and `studio`: `none` or `room` |
| `DELETE /api/storage/google` | signed in | forgets the permission of Google                                                       |

Better Auth connects a Google Drive, at `/api/auth/link-social`.
