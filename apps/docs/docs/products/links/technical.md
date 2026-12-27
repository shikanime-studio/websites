---
sidebar_position: 2
sidebar_label: Technical
---

# Links: technical

The code is in
[`apps/links`](https://github.com/shikanime-studio/websites/tree/main/apps/links).
It is an Astro site with Tailwind and the CSS of `@shikanime-studio/design`,
like the [studio site](../www/technical).

## Commands

```sh
pnpm dev                     # http://localhost:3105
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

| Path                            | What it holds                   |
| ------------------------------- | ------------------------------- |
| `src/pages/[...language]/<name>/index.astro` | one person's page, in each language |
| `src/i18n/messages.ts` | the texts in English, French and Japanese |
| `src/components/Profile.astro`  | the face, the name and the motto |
| `src/components/LinkList.astro` | the links                       |
| `src/layouts/BaseLayout.astro`  | head, header, Mixpanel          |
| `src/pages/index.ts`            | sends `/` to shikanime.studio   |

## Deploy

Merging to `main` deploys it. By hand: `pnpm build && pnpm run deploy`.
