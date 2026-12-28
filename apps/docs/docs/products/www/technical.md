---
sidebar_position: 2
sidebar_label: Technical
---

# Studio site: technical

The code is in
[`apps/www`](https://github.com/shikanime-studio/websites/tree/main/apps/www).
It is an Astro site with Tailwind and the CSS of `@shikanime-studio/design`.
There is no React.

## Commands

```sh
pnpm dev                     # http://localhost:3106
pnpm check && pnpm lint && pnpm test
pnpm test:e2e
pnpm build
```

## Settings

| Name                       | Where           | Purpose          |
| -------------------------- | --------------- | ---------------- |
| `PUBLIC_MIXPANEL_TOKEN`    | build           | Mixpanel project |
| `PUBLIC_MIXPANEL_API_HOST` | build, optional | Mixpanel address |

## Where things are

| Path                          | What it holds                                   |
| ----------------------------- | ----------------------------------------------- |
| `src/pages/[...language]/index.astro` | the page, section by section, once for each language |
| `src/data/sections.ts`        | the sections that the header leads to           |
| `src/i18n/messages.ts`        | the texts in English, French and Japanese       |
| `src/components/SiteHeader.astro` | the header                                  |
| `src/scripts/page.ts`         | the section on show                             |
| `src/scripts/index-table.ts`  | choosing an app in the table                    |
| `src/layouts/BaseLayout.astro` | head, icons, Mixpanel                          |

## Languages

The front page is built once for each language. The English one, at `/`, sends
the browser on before it shows: to the language chosen in any of the apps, or
else to the first one the browser asks for. `StudioLanguageHead.astro` in
`packages/design` does that, and tells search engines about the other languages.
The page for an address that does not exist is written on request, in the
reader's language.

## A new section

Add it to `sections.ts` and its name to `messages.ts`, write its component
around `Section.astro`, and put it in `index.astro` at the same place in the
order.

## Deploy

Merging to `main` deploys it. By hand: `pnpm build && pnpm run deploy`.
