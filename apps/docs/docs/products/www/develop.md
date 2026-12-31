---
position: 2
label: Develop
---

# Develop the studio site

Run the studio site on your computer, change what it says, and deploy it. The
code is in
[`apps/www`](https://github.com/shikanime-studio/websites/tree/main/apps/www).
It's on TanStack Start with Tailwind, [like the other apps](../shared-parts.md),
and has the look of Astryx from `@shikanime-studio/design`, as every app has.
Who is signed in is the menu of the apps too, loaded after the page. To see it,
start Accounts as well: `pnpm dev` in `apps/accounts`.

## Before you begin

[Set up your computer](../../contributing/get-started.md).

## Run it

```sh
pnpm dev                     # http://localhost:3106
pnpm check && pnpm lint && pnpm test
pnpm test:e2e
pnpm build
```

## Change what it says

| To change                     | Edit                                                  |
| ----------------------------- | ----------------------------------------------------- |
| the words, in every language  | `src/i18n/messages.ts`                                |
| a section                     | its component in `src/components`                     |
| the name or address of an app | `packages/design/src/apps.ts`, which every app shares |
| what an app is for            | `packages/design/src/i18n/studio-words.ts`            |

## Add a section

1. Add it to `src/data/sections.ts`, and its name to `src/i18n/messages.ts`.
2. Write its component around `Section.tsx`.
3. Put it in `FrontPage.tsx`, at the same place in the order.

## Languages

The front page is built once for each language. The English one, at `/`, sends
the browser on before it shows: to the language chosen in any of the apps, or
else to the first one the browser asks for. `StudioWrittenHead` in
`packages/design` does that, and tells search engines about the other languages.
The page for an address that does not exist is written on request, in the
reader's language.

## Change a legal page

Each page is one file per language in `packages/foundation/src/legal/texts`. The
site shows them in each language, and every app that people sign in to shows them
inside, at `/legal/terms`, `/legal/privacy` and `/legal/notice`.

1. Change all three languages together. A browser test finds a part that one of
   them misses. Where they differ, the French one counts.
2. Change the date at the top of each file.

A changed text is on the site and in each app once that one is published again.

The privacy page says what each app keeps, and who else gets it. It has to be
true, so a change to that in any app comes with a change to the page.

## Source map

| Path                                       | What it holds                                                |
| ------------------------------------------ | ------------------------------------------------------------ |
| `src/components/pages/FrontPage.tsx`       | the page, section by section, once for each language         |
| `src/routes/`                              | the addresses: the page and the legal pages in each language |
| `src/data/pages.ts`                        | every page that the build writes                             |
| `src/data/sections.ts`                     | the sections that the header leads to                        |
| `src/platform.ts` | all that comes from Cloudflare |
| `src/i18n/messages.ts`                     | the texts in English, French and Japanese                    |
| `src/components/navigation/SiteHeader.tsx` | the header                                                   |
| `src/hooks/useSectionOnShow.ts`            | the section on show                                          |
| `src/components/sections/`                 | the sections, with the table of apps                         |
| `src/routes/__root.tsx`                    | head, icons                                                  |

## Deploy

Merging to `main` deploys it. By hand: `pnpm build && pnpm run deploy`.
