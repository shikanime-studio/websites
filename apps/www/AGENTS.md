# The studio site

`shikanime.studio`: one page for each language, and the legal pages. Written
when it is built, with no database.

Read the `AGENTS.md` of the root and `apps/AGENTS.md` first.

```sh
pnpm -C apps/www dev        # http://localhost:3106
pnpm -C apps/www check
pnpm -C apps/www lint
pnpm -C apps/www test
pnpm -C apps/www test:e2e
```

## Copy from

| To make | Copy |
| --- | --- |
| a section | `src/components/sections/MissionSection.tsx` |
| a component test | `src/components/sections/ContactSection.spec.tsx` |

## Where things are

| Path | What |
| --- | --- |
| `src/components/pages/FrontPage.tsx` | the page, section by section |
| `src/data/sections.ts` | the sections that the header leads to |
| `src/data/pages.ts` | every page that the build writes |
| `packages/design/src/apps.ts` | the name and address of each app |
| `packages/foundation/src/legal/texts` | the legal pages, for all apps |
| `src/i18n/messages.ts` | the words |

The whole list is "Source map" in
`apps/docs/docs/products/www/develop.md`.

## Careful

- Do not use Effect here, so that the page stays small.
- Change a legal text in all three languages together, with the date at its top.
  Where they differ, the French one counts.
- Write nothing about the studio that the task does not say.
