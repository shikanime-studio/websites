---
position: 2
label: Develop the site
---

# Develop the Hakurei site

Run the site of the game on your computer, change it, and deploy it. The code is
in
[`apps/hakurei`](https://github.com/shikanime-studio/websites/tree/main/apps/hakurei).
It's on TanStack Start with Tailwind, like the [studio site](../www/develop.md).
The game has a [repository](https://github.com/shikanime-studio/hakurei) of its
own.

## Before you begin

[Set up your computer](../../contributing/get-started.md).

## Run it

```sh
pnpm dev                     # http://localhost:3109
pnpm check && pnpm lint && pnpm test
pnpm test:e2e
pnpm test:offline
pnpm build
```

## Change the words

They are in `src/i18n/messages.ts`, in every language. The class `written` gives
a name the font of the headings.

The styles of each part are in `src/assets/parts`, under the class of that part.

## Change a picture

The pictures in `src/assets/scenes` are the game's own screen, without its bars,
at 1920 by 1080. Take new ones from the game when its look changes, and save
them as WebP. Those of the places are brighter than in the game, as on a clear
day. The board of the duel is drawn over `duel.webp`, so its place is
in `board` and `middle` of `src/lib/duel.ts`.

Hakurei is a fan work. Follow the
[guidelines of Touhou Project](https://touhou-project.news/guideline/): use
nothing taken out of the original games, and keep the notice at the end of the
page.

## Source map

| Path                       | What it holds                                 |
| -------------------------- | --------------------------------------------- |
| `src/components/gate/`     | the round window, and the choice of a place   |
| `src/components/cards/`    | the four cards without a name                 |
| `src/components/duel/`     | the turn to play                              |
| `src/components/land/`     | the row of regions                            |
| `src/components/story/`    | the chapters                                  |
| `src/components/terms/`    | what the game promises                        |
| `src/components/closing/`  | the state of the game, and the notices        |
| `src/assets/parts/`        | the styles of each of these                   |
| `src/platform.ts` | all that comes from Cloudflare |
| `src/lib/danmaku.ts`       | the shapes and the paths of the bullets       |
| `src/lib/duel.ts`          | the rules of the turn                         |

## Deploy

A merge to `main` [deploys the site](../cloudflare.md#how-a-merge-goes-live), at
the address in its `wrangler.jsonc`.
