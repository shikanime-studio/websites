# Transfert

Sends files with a link that expires, and shows them to who opens it.

Read the `AGENTS.md` of the root and `apps/AGENTS.md` first.

```sh
pnpm -C apps/transfert db:migrate:local
pnpm -C apps/transfert dev        # http://localhost:5173
pnpm -C apps/transfert check
pnpm -C apps/transfert lint
pnpm -C apps/transfert test
pnpm -C apps/transfert test:e2e
```

## Copy from

| To make | Copy |
| --- | --- |
| a step of sending | `src/components/sending/PickedFiles.tsx` |
| a rule for links, with its test | `src/lib/links/link-pass.ts` and `src/lib/links/link-pass.spec.ts` |
| a browser test of the whole way | `tests/e2e/whole-way.spec.ts` |

## Where things are

| Path | What |
| --- | --- |
| `src/lib/transfer-store.ts` | links and their files, in D1 and R2 |
| `src/lib/phase.ts` | the steps of sending |
| `src/lib/links` | who may open a link |
| `src/lib/requests` | asking others for files |
| `src/lib/boites` | files that are kept in Boites |
| `src/routes/api/t/$.ts` | sending and receiving contents |
| `packages/transfert-sdk` | the calls, and the limits of a transfer |
| `src/i18n/messages.ts` | the words |

The whole list is "Source map" in
`apps/docs/docs/products/transfert/develop.md`.

## Careful

- Every way to the contents of a link asks `mayOpen` first.
- Send files only with the headers of `packages/preview/src/file-headers.ts`.
- The server checks each limit again. The page only says it sooner.
- `createTransfer` answers `TransferRefused` for what can't be sent. Any other
  failure counts as no answer, and is tried again.
- D1 takes 100 values in a statement. A Worker has 128 MB of memory: stream
  files, never hold one.
