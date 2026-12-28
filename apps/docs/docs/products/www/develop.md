---
sidebar_position: 2
sidebar_label: Develop
---

# Develop the studio site

Run the studio site on your computer, change what it says, and deploy it. The
code is in
[`apps/www`](https://github.com/shikanime-studio/websites/tree/main/apps/www).
It's an Astro site with Tailwind and the CSS of `@shikanime-studio/design`.
There is no React.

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

| To change                     | Edit                                          |
| ----------------------------- | --------------------------------------------- |
| the words, in every language  | `src/i18n/messages.ts`                        |
| a section                     | its component in `src/components`             |
| the name or address of an app | `packages/design/src/apps.ts`, which every app shares |
| what an app is for            | `packages/design/src/i18n/studio-words.ts`    |

## Add a section

1. Add it to `src/data/sections.ts`, and its name to `src/i18n/messages.ts`.
2. Write its component around `Section.astro`.
3. Put it in `index.astro`, at the same place in the order.

## Settings

| Name                       | Where           | Purpose          |
| -------------------------- | --------------- | ---------------- |
| `PUBLIC_MIXPANEL_TOKEN`    | build           | Mixpanel project. Without it, nobody is asked or recorded |
| `PUBLIC_MIXPANEL_API_HOST` | build, optional | Mixpanel address |

## Languages

The front page is built once for each language. The English one, at `/`, sends
the browser on before it shows: to the language chosen in any of the apps, or
else to the first one the browser asks for. `StudioLanguageHead.astro` in
`packages/design` does that, and tells search engines about the other languages.
The page for an address that does not exist is written on request, in the
reader's language.

## Change a legal page

Each page is one file per language in `src/content/legal`.

1. Change all three languages together. A browser test finds a part that one of
   them misses. Where they differ, the French one counts.
2. Change the date at the top of each file.

The privacy page says what each app keeps, and who else gets it. It has to be
true, so a change to that in any app comes with a change to the page.

## Source map

| Path                          | What it holds                                   |
| ----------------------------- | ----------------------------------------------- |
| `src/pages/[...language]/index.astro` | the page, section by section, once for each language |
| `src/pages/[...language]/legal/[page].astro` | the legal pages, once for each language |
| `src/content/legal`           | their texts, in a folder for each language      |
| `src/lib/legal-markdown.ts`   | the links between them, and lines in Japanese   |
| `src/data/sections.ts`        | the sections that the header leads to           |
| `src/i18n/messages.ts`        | the texts in English, French and Japanese       |
| `src/components/navigation/SiteHeader.astro` | the header                                  |
| `src/scripts/page.ts`         | the section on show                             |
| `src/scripts/index-table.ts`  | choosing an app in the table                    |
| `src/layouts/BaseLayout.astro` | head, icons, asking to record visits           |

## Deploy

Merging to `main` deploys it. By hand: `pnpm build && pnpm run deploy`.
