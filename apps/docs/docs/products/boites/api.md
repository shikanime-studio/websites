---
position: 3
label: API
---

# Boites API

Boites answers calls of [Effect RPC](https://effect.website) at `POST /rpc`. The
contract is
in [`packages/boites-sdk`](../../../../../packages/boites-sdk/README.md).
Both sides write calls as bytes, with `layerBoxSerialization`, since most of
what they carry is files.

## Use it from an app

For files, use `Files.layer`. It is a `Vfs`, like every other place for files:

```ts
import * as Files from "@shikanime-studio/boites-sdk/files";

const files = Files.layer({
  site: "https://boites.shikanime.studio",
  token, // an Effect that gives the access token, before each call
  box, // left out for the drive
});
```

To ask with nobody signed in, take the token from `ownToken` of
`packages/sdk/src/own-token.ts`, and register the app with `--own boxes`.

For the rest, `Boxes` of `@shikanime-studio/boites-sdk/boxes` has the calls
below, and its `layer` takes the same `site` and `token`. Register the app in
Accounts with `--uses files` first: see
[Using another app for someone](../accounts/architecture.md#using-another-app-for-someone).

## Calls

Each one takes `box`, which is `drive` or the id of a box, but for `apps`,
`places`, `choosePlace` and `forgetGoogle`. Those four are for the page of Boites
only, and are in `./contract` of the package.

| Call           | Takes                     | What it does                        |
| -------------- | ------------------------- | ----------------------------------- |
| `box`          |                           | which storage, bytes used, and the limit, which can be null |
| `makeBox`      | `owner`                   | makes a box for this app. In its own name, it says whose room it takes |
| `pass`         | `may`                     | what opens a box of this app for someone else, to `look` or to `change`, for ten minutes |
| `apps`         |                           | the apps with files for this person, and the bytes of each. |
| `places` | | where new files can go and go now: `google`, `studio` and `chosen` |
| `choosePlace` | `storage` | sends new files to `google` or `studio` |
| `forgetGoogle` | | forgets the permission of Google |
| `changes`      | `since`                   | what changed, 500 at a time         |
| `list`         | `id`                      | what a folder holds. The top is `root` |
| `stat`         | `id`                      | one file or folder                  |
| `read`         | `id`, `offset`, `length`  | the bytes, as a stream              |
| `makeFolder`   | `id`, `folder`, `name`    | a folder                            |
| `remove`       | `id`                      | puts it in the bin, with all it holds |
| `move`         | `id`, `folder`, `name`    | another name, another folder, or both |
| `bin`          | `before`                  | what was deleted, the last first, 200 at a time |
| `putBack`      | `id`                      | out of the bin, with what was deleted with it |
| `erase`        | `id`                      | erases it from the bin, or all of the bin without `id` |
| `begin`        | `id`, `what`              | starts to send a file, or a new content of one, and says how many parts go at once |
| `fill`         | `id`, `part`, `bytes`     | a part, of at most 8 MiB            |
| `finish`       | `id`                      | puts the file in its place          |
| `cancel`       | `id`                      | gives it up                         |
| `keep`         | `id`, `revisions`, `reader` | keeps up to 5,000 versions, also for the app `reader`, and says how large each is |
| `showKept`     | `id`                      | a pass for those versions, for ten minutes |
| `letGo`        | `id`                      | stops keeping them                  |
| `readRevision` | `id`, `offset`, `length`  | the bytes of a version              |

A [pass](./architecture.md#a-pass-for-someone-else) is shown as the token. With
one for `look`, only `box`, `changes`, `list`, `stat` and `read` answer. With one
for `change`, so do `makeFolder`, `remove`, `move`, `begin`, `fill`, `finish` and
`cancel`.

`makeBox`, `makeFolder`, `begin` and `keep` take a new UUID. Sent again with the
same one, they do nothing twice.

## The address of a kept version

`keptUrl` of `@shikanime-studio/boites-sdk/boxes` gives the address where a
browser gets a version, with a pass of `showKept`:

```text
GET /api/kept/<pass>/<revision>?name=<file name>
```

It is saved under that name, or shown with `&preview`. It takes a `Range`.
Without a valid pass it answers 403, and 404 for what is not kept under it.

## Errors

| Error         | When                                                      |
| ------------- | --------------------------------------------------------- |
| `Denied`      | no valid token, or no such box for this person and app    |
| `NotFound`    | the box has nothing with this id                          |
| `NameTaken`   | the folder has something with this name                   |
| `BadName`     | not every place can keep this name                        |
| `Changed`     | someone else wrote the file first, or the id was used for something else |
| `Full`        | no room left for this person |
| `StudioFull`  | no room left for anyone |
| `InsideItself` | a folder can't go into itself, or into one that it holds |
| `WrongSize`   | a part is not as long as it has to be, or some are missing |
| `Unavailable` | try again                                                 |

## What's next

- [How it is built](./architecture.md)
