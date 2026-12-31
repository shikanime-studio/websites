# Boites

Keeps people's folders and files, for its own page and for the other apps.

Read the `AGENTS.md` of the root and `apps/AGENTS.md` first.

```sh
pnpm -C apps/boites db:migrate:local
pnpm -C apps/boites dev        # http://localhost:3108
pnpm -C apps/boites check
pnpm -C apps/boites lint
pnpm -C apps/boites test
pnpm -C apps/boites test:e2e
```

## Copy from

| To make | Copy |
| --- | --- |
| a page | `src/routes/bin.tsx` |
| a list | `src/components/bin/BinView.tsx` |
| a window with a field | `src/components/files/RenameEntry.tsx` |
| a rule for files, with its test | `src/lib/bin.ts` and `src/lib/bin.spec.ts` |

## Where things are

| Path | What |
| --- | --- |
| `src/lib/boxes.ts` | opening a box, and the room of its owner |
| `src/lib/entries.ts` | files and folders |
| `src/lib/uploads.ts` | files on their way, in parts |
| `src/lib/storage.ts` | what a storage has to do |
| `src/lib/files` | what this browser has of someone's files |
| `src/lib/policy.ts` | its limits and times |
| `src/rpc` | who may ask, and what answers each call |
| `packages/boites-sdk` | the contract and the client |

The whole list is "Where things are" in
`apps/docs/docs/products/boites/develop.md`.

## Careful

- Every call goes through `openBox`, and every SQL statement names the box.
  Without it, one person reads the files of another.
- `openBox` takes the id of a person in Accounts (`account.account_id`), not
  `user.id`.
- What changes an entry is a batch that begins with `countChange`. Without it,
  other devices don't hear of it.
- What adds or erases bytes changes `used_bytes` in the same batch.
- Send files only with the headers of `packages/preview/src/file-headers.ts`:
  they are other people's files, on our address.
- D1 takes 100 values in a statement. A Worker has 128 MB of memory: never hold
  a whole file.
- Boites only keeps files. It knows nothing of projects or sorties.
