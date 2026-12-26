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
pnpm dev                     # http://localhost:4321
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
| `src/pages/index.astro`       | the page, section by section                    |
| `src/data/sections.ts`        | the sections that the header leads to           |
| `src/data/products.ts`        | what is said of each app                        |
| `src/data/projects.ts`        | the projects                                    |
| `src/components/SiteHeader.astro` | the header                                  |
| `src/scripts/page.ts`         | the section on show, light and dark, copying    |
| `src/scripts/index-table.ts`  | choosing an app in the table                    |
| `src/layouts/BaseLayout.astro` | head, icons, Mixpanel                          |

## A new section

Add it to `sections.ts`, write its component around `Section.astro`, and put it
in `index.astro` at the same place in the order.

## Deploy

Merging to `main` deploys it. By hand: `pnpm build && pnpm run deploy`.
