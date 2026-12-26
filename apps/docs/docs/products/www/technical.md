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
| `src/pages/index.astro`       | the page, slide by slide                        |
| `src/data/slides.ts`          | the slides, and which key leads where. Pure     |
| `src/data/products.ts`        | the apps                                        |
| `src/components/Panel.astro`  | the bars at the top and bottom, and the numbers |
| `src/scripts/panel.ts`        | keys, buttons, light and dark, copying          |
| `src/scripts/index-table.ts`  | choosing an app in the table                    |
| `src/layouts/BaseLayout.astro` | head, icons, Mixpanel                          |

## A new slide

Add it to `slides.ts`, write its component around `Slide.astro`, and put it in
`index.astro` at the same place in the order.

## Deploy

Merging to `main` deploys it. By hand: `pnpm build && pnpm run deploy`.
