---
sidebar_position: 2
sidebar_label: Develop the site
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

They are in `src/i18n/messages.ts`, in all three languages. The class `written`
gives a name the font of the brush.

The styles of each part are in `src/assets/parts`, under the class of that part.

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
| `src/assets/parts/`        | the styles of each of these                   |
| `src/lib/danmaku.ts`       | the shapes and the paths of the bullets       |
| `src/lib/duel.ts`          | the rules of the turn                         |

## Deploy

A merge to `main` doesn't deploy the site. [Alchemy](https://alchemy.run) does,
from `alchemy.run.ts` at the root of the repository. It builds the site, and
makes its Worker and its address.

1. Have `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` in your environment,
   as in
   [Change cloud resources](../../infrastructure/guides/change-cloud-resources.md).

2. At the root of the repository, see what would change:

   ```sh
   pnpm alchemy plan --stage prod --include hakurei
   ```

3. When that's what you expect, deploy it:

   ```sh
   pnpm alchemy deploy --stage prod --include hakurei
   ```

`--include` leaves the databases of the other apps alone. The site has one stage,
`prod`, as its address can belong to only one Worker.

The site also has the script `deploy` that every app has. Don't use it here:
Alchemy wouldn't know what it changed.
