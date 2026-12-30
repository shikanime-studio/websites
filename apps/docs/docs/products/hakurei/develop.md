---
sidebar_position: 2
sidebar_label: Develop the site
---

# Develop the Hakurei site

Run the site of the game on your computer, change it, and deploy it. The code is
in
[`apps/hakurei`](https://github.com/shikanime-studio/websites/tree/main/apps/hakurei).
The game has a [repository](https://github.com/shikanime-studio/hakurei) of its
own.

## Before you begin

[Set up your computer](../../contributing/get-started.md).

## Run it

```sh
pnpm dev                     # http://localhost:3108
pnpm check && pnpm lint && pnpm test
pnpm test:e2e
pnpm test:offline
pnpm build
```

## Change the words

1. Change `src/i18n/messages.ts`, in all three languages.
2. Run `scripts/cut-fonts.sh`. The fonts only hold the letters that the site
   uses, so a new character is missing until then. It needs `pyftsubset`, from
   Python's `fonttools` with `brotli`.

The names that are written with the brush are listed in `src/i18n/names.ts`.

## Change a picture

The pictures in `src/assets/scenes` are the game's own screen, without its bars,
at 1920 by 1080. Take new ones from the game when its look changes, and save
them as WebP. The board of the duel is drawn over `duel.webp`, so its place is
in `board` and `middle` of `src/lib/duel.ts`.

Hakurei is a fan work. Follow the
[guidelines of Touhou Project](https://touhou-project.news/guideline/): use
nothing taken out of the original games, and keep the notice at the end of the
page.

## Source map

| Path                       | What it holds                                 |
| -------------------------- | --------------------------------------------- |
| `src/components/gate/`     | the torii that one walks through              |
| `src/components/cards/`    | the four cards without a name                 |
| `src/components/duel/`     | the turn to play                              |
| `src/components/land/`     | the picture scroll of the regions             |
| `src/components/story/`    | the chapters                                  |
| `src/components/terms/`    | what the game promises                        |
| `src/components/closing/`  | the state of the game, and the notices        |
| `src/lib/danmaku.ts`       | the shapes and the paths of the bullets       |
| `src/lib/duel.ts`          | the rules of the turn                         |
| `scripts/draw-icons.ts`    | draws the icons in `public`                   |

## Deploy

By hand: `pnpm build && pnpm run deploy`. A merge to `main` doesn't deploy it
until its Worker is connected in Workers Builds, as in
[Deploy a web app](../../contributing/deploy-a-web-app.md).
