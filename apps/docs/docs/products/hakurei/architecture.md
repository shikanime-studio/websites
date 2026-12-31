---
position: 1
label: Architecture
---

# Architecture of the Hakurei site

The site of [Hakurei](./index.md) is one static page, in every language of the
studio. Its cards and its duel can be played once React is there, on top of a
page that can be read without scripts.

```mermaid
flowchart LR
  GAME[hakurei-app] -->|pictures, by hand| ART[src/assets]
  WORDS[src/i18n/messages.ts] --> PAGE["src/routes/…language/index.tsx"]
  ART --> PAGE
  SHARED["packages/design, offline, config"] --> PAGE
  PAGE -->|build| HTML[HTML]
  HTML --> W[Cloudflare Worker and assets]
```

## A look of its own

The page doesn't look like the other apps, as it belongs to the game. All else
is as in the [studio site](../www/architecture.md): TanStack Start, Tailwind, the
shared settings, languages, text font and icons, and the worker for reading
without a connection.

- **The gate.** The page opens under a torii of the shrine, and scrolling walks
  through it. The land behind it is the game itself.
- **Names are written with a brush.** In the story, a card without its name does
  nothing. So the font of the brush is only for names: of cards, places and
  chapters. Headings are in Zen Antique, and the rest is in the shared font.
- **Lacquer, paper and night** are the three grounds. Gold is for what counts.

## The duel

`src/lib/duel.ts` plays one turn by the rules of `hakurei-core`: marks, steps,
the range of a card, a near miss, and what breaks a declared card. It's a copy
of a few rules, not the game's code. When one of them changes in the game,
change it here too.

The rules are pure functions, and `src/components/duel/` draws what they return.
`src/lib/volley.ts` lets the bullets fly on a canvas over it.

## The pictures

`sizedPictures` of `packages/config` makes each picture smaller when the site is
built, in the widths and formats that its import asks for. A browser takes the
one that fits its screen.

## The fonts

Yuji Boku and Zen Antique come from Fontsource, in about a hundred slices each,
as they hold thousands of characters. A browser only gets the slices that a page
needs, and the worker keeps those when it first sees them.

## What it keeps

Nothing about its visitors, and it counts no visits. The language somebody
chooses is remembered as in every app.
