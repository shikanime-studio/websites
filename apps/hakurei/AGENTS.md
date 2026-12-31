# Hakurei

The site of the game Hakurei. It has a look of its own, no sign-in and no
database.

Read the `AGENTS.md` of the root and `apps/AGENTS.md` first.

```sh
pnpm -C apps/hakurei dev        # http://localhost:3109
pnpm -C apps/hakurei check
pnpm -C apps/hakurei lint
pnpm -C apps/hakurei test
pnpm -C apps/hakurei test:e2e
```

## Copy from

| To make | Copy |
| --- | --- |
| a part of the page | `src/components/story/Story.tsx`, with its styles in `src/assets/parts` |
| a rule of the duel, with its test | `src/lib/duel.ts` and `src/lib/duel.spec.ts` |

## Where things are

| Path | What |
| --- | --- |
| `src/components/pages/FrontPage.tsx` | the page, part by part |
| `src/assets/parts` | the styles of each part |
| `src/assets/scenes` | pictures of the game |
| `src/lib/danmaku.ts` | shapes and paths of the bullets |
| `src/i18n/messages.ts` | the words |

The whole list is "Source map" in
`apps/docs/docs/products/hakurei/develop.md`.

## Careful

- Do not bring the look of the other apps here, or this look to them.
- It is a fan work. Use nothing taken out of the original games, and keep the
  notice at the end of the page.
- The page moves a lot: respect `prefers-reduced-motion`.
