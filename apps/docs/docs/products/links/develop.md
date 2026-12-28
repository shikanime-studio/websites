---
sidebar_position: 2
sidebar_label: Develop
---

# Develop Links

Run Links on your computer, change a page, and deploy it. The code is in
[`apps/links`](https://github.com/shikanime-studio/websites/tree/main/apps/links).
It's an Astro site with Tailwind and the CSS of `@shikanime-studio/design`, like
the [studio site](../www/develop.md).

## Before you begin

[Set up your computer](../../contributing/get-started.md).

## Run it

```sh
pnpm dev                     # http://localhost:3105
pnpm check && pnpm lint && pnpm test
pnpm test:e2e
pnpm build
```

## Change a page

The links are in the page itself: `src/pages/[...language]/<name>/index.astro`.

## Add a person

1. Copy one of the folders in `src/pages/[...language]/`, and name it after the
   person.
2. Change the links and the words.
3. Add the page to the list in `src/pages/404.astro`.

## Settings

| Name                       | Where           | Purpose          |
| -------------------------- | --------------- | ---------------- |
| `PUBLIC_MIXPANEL_TOKEN`    | build           | Mixpanel project. Without it, nobody is asked or recorded |
| `PUBLIC_MIXPANEL_API_HOST` | build, optional | Mixpanel address |

## Source map

| Path                            | What it holds                   |
| ------------------------------- | ------------------------------- |
| `src/pages/[...language]/<name>/index.astro` | one person's page, in each language |
| `src/i18n/messages.ts` | the texts in English, French and Japanese |
| `src/components/profile/Profile.astro`  | the face, the name and the motto |
| `src/components/profile/LinkList.astro` | the links                       |
| `src/layouts/BaseLayout.astro`  | head, header, asking to record visits |
| `src/pages/index.ts`            | sends `/` to shikanime.studio   |

## Deploy

Merging to `main` deploys it. By hand: `pnpm build && pnpm run deploy`.
