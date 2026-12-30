---
sidebar_position: 2
sidebar_label: Develop
---

# Develop Links

Run Links on your computer, change a page, and deploy it. The code is in
[`apps/links`](https://github.com/shikanime-studio/websites/tree/main/apps/links).
It's on TanStack Start with Tailwind, [like the other apps](../shared-parts.md),
and takes the CSS of `@shikanime-studio/design`. No page needs a component of
Astryx, which keeps it light.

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

The name, the motto and the links of everyone are in `src/lib/profiles.ts`.

## Add a person

Add them to `profiles` in `src/lib/profiles.ts`, under their handle. The page in
each language, the sitemap and the list on the page that is not found follow. Each
link names its service, whose mark is in `src/lib/service-marks.ts`.

## Settings

| Name                       | Where           | Purpose          |
| -------------------------- | --------------- | ---------------- |
| `PUBLIC_MIXPANEL_TOKEN`    | build           | Mixpanel project. Without it, nobody is asked or recorded |
| `PUBLIC_MIXPANEL_API_HOST` | build, optional | Mixpanel address |

## Source map

| Path                            | What it holds                   |
| ------------------------------- | ------------------------------- |
| `src/lib/profiles.ts`           | everyone's name, motto and links |
| `src/lib/addresses.ts`          | which page is at an address, and in which language |
| `src/routes/{-$language}/$handle.tsx` | one person's page, in each language |
| `src/routes/__root.tsx`         | head, header, asking to record visits |
| `src/routes/index.ts`           | sends `/` to shikanime.studio   |
| `src/lib/service-marks.ts`      | the marks of the services linked to |
| `src/i18n/messages.ts`          | the texts in English, French and Japanese |
| `src/components/profile/`       | the face, the name, the motto and the links |

## Deploy

Merging to `main` deploys it. By hand: `pnpm build && pnpm run deploy`.
