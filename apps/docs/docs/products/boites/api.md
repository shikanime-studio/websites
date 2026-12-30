---
sidebar_position: 3
sidebar_label: API
---

# Boites API

Boites answers calls of [Effect RPC](https://effect.website) at `POST /rpc`. The
contract is
[`packages/vfs/src/boites/contract.ts`](https://github.com/shikanime-studio/websites/blob/main/packages/vfs/src/boites/contract.ts).
Both sides write calls as bytes, with `layerBoxSerialization`, since most of
what they carry is files.

## Use it from an app

For files, use `layerBoites`. It is a `Vfs`, like every other place for files:

```ts
import { layerBoites } from "@shikanime-studio/vfs/boites";

const files = layerBoites({
  url: "https://boites.shikanime.studio",
  token, // an Effect that gives the access token, before each call
  box, // left out for the drive
});
```

To ask with nobody signed in, take the token from `ownToken` of
`packages/sdk/src/own-token.ts`, and register the app with `--own boxes`.

For the rest, `boitesApi({ url, token })` has every call below. Register the app
in Accounts with `--uses files` first: see
[Using another app for someone](../accounts/architecture.md#using-another-app-for-someone).

## Calls

Each one takes `box`, which is `drive` or the id of a box, but for `apps`,
`places`, `choosePlace` and `forgetGoogle`. Those four are for the page of Boites
only.

| Call           | Takes                     | What it does                        |
| -------------- | ------------------------- | ----------------------------------- |
| `box`          |                           | which storage, bytes used, and the limit, which can be null |
| `makeBox`      | `owner`                   | makes a box for this app. In its own name, it says whose room it takes |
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
| `keep`         | `id`, `revisions`, `reader` | keeps up to 5,000 versions, also for the app `reader` |
| `letGo`        | `id`                      | stops keeping them                  |
| `readRevision` | `id`, `offset`, `length`  | the bytes of a version              |

`makeBox`, `makeFolder`, `begin` and `keep` take a new UUID. Sent again with the
same one, they do nothing twice.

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
