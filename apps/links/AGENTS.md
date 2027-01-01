# Links

A page of links for each person, at `/<handle>`. Whoever signs in makes their
own, with their sorties and a QR code.

Read the `AGENTS.md` of the root and `apps/AGENTS.md` first.

```sh
pnpm -C apps/links db:migrate:local
pnpm -C apps/links dev        # http://localhost:3105
pnpm -C apps/links check
pnpm -C apps/links lint
pnpm -C apps/links test
pnpm -C apps/links test:e2e
```

## Copy from

| To make | Copy |
| --- | --- |
| a window over one's own page | `src/components/own-page/LinkWindow.tsx` |
| a rule with a database, and its test | `src/lib/links/links.ts` and `src/lib/links/links.spec.ts` |
| the mark of a service | an entry in `src/lib/service-marks.ts`, and its site in `src/lib/links/service-of.ts` |
| something that another app can show on a page | `packages/links-sdk/src/sorties.ts` |

## Where things are

| Path | What |
| --- | --- |
| `src/lib/links/links.ts` | adds, changes, moves and removes links |
| `src/lib/links/page.ts` | whose page it is, for them and for others |
| `src/lib/links/sorties.ts` | what is asked of Sorties, and kept |
| `src/lib/qr-code` | the QR code, and its picture |
| `src/lib/profiles.ts` | the pages that are written in the code |
| `src/components/own-page` | one's own page, and its windows |
| `src/components/profile` | the page that others see |
| `src/rpc/handlers.ts` | the calls of its own pages |
| `packages/links-sdk` | the contract |
| `src/i18n/messages.ts` | the words |

The whole list is "Source map" in
`apps/docs/docs/products/links/develop.md`.

## Careful

- Accounts keeps the handles. The copy here is only for when it does not answer.
- Strangers open these pages. Show only what the person let others see.
- Add a real person or a link to `src/lib/profiles.ts` only when the task gives
  it.
