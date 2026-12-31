# Docs

The documentation for developers, the design system and the pages of the
libraries. Its pages are Markdown in `docs`, written when the app is built.

Read the `AGENTS.md` of the root and `apps/AGENTS.md` first.

```sh
pnpm -C apps/docs dev        # http://localhost:3104
pnpm -C apps/docs check
pnpm -C apps/docs lint
pnpm -C apps/docs test
pnpm -C apps/docs test:e2e
pnpm -C apps/docs build      # fails on a broken link
```

## Copy from

| To make | Copy |
| --- | --- |
| a page | one beside it, in the shape that `docs/contributing/documentation.md` gives |
| a live example of a component | `src/components/examples/StudioOff.tsx` |
| a drawing | `src/components/drawings/BackupLayers.tsx` |

## Where things are

| Path | What |
| --- | --- |
| `docs` | the pages, one folder for each section |
| `docs/products` | one folder for each app |
| `src/data/sections.ts` | the sections, in order |
| `src/lib/broken-links.ts` | what stops the build |
| `public/_redirects` | where pages that moved are now |

The whole list is "Source map" in
`apps/docs/docs/products/docs/develop.md`.

## Careful

- To change a text, edit only Markdown. The code in `src` stays as it is.
- The site is public. No secrets, no private addresses, no names of people.
- A page that moves gets a line in `public/_redirects`, with and without the
  last slash.
- Lines have at most 80 characters.
- The pages of the libraries are the `README.md` of each package. Edit those.
- What people who use an app read is in `apps/<app>/guide`, not here.
