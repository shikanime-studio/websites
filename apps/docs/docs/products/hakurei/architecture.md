---
sidebar_position: 1
sidebar_label: Architecture
---

# Architecture of the Hakurei site

The site of [Hakurei](./index.md) is one static page in three languages. Its
cards and its duel are small scripts on top of a page that can be read without
them.

```mermaid
flowchart LR
  GAME[hakurei-app] -->|pictures, by hand| ART[src/assets]
  WORDS[src/i18n/messages.ts] --> PAGE["pages/…language/index.astro"]
  ART --> PAGE
  FONTS[scripts/cut-fonts.sh] --> PAGE
  WORDS --> FONTS
  PAGE -->|build| HTML[HTML]
  HTML --> W[Cloudflare Worker and assets]
```

## A look of its own

The page doesn't look like the other apps, as it belongs to the game. It takes
the languages, the addresses and the worker for reading without a connection
from the shared packages, and no colours, fonts or components.

- **The gate.** The page opens under a torii of the shrine, and scrolling walks
  through it. The land behind it is the game itself.
- **Names are written with a brush.** In the story, a card without its name does
  nothing. So the font of the brush is only for names: of cards, places and
  chapters. Everything else is in the two printed fonts.
- **Lacquer, paper and night** are the three grounds. Gold is for what counts.

## The duel

`src/lib/duel.ts` plays one turn by the rules of `hakurei-core`: marks, steps,
the range of a card, a near miss, and what breaks a declared card. It's a copy
of a few rules, not the game's code. When one of them changes in the game,
change it here too.

The rules are pure functions, and `src/scripts/duel.ts` draws what they return.

## What it keeps

Nothing about its visitors, and it counts no visits. The language somebody
chooses is remembered as in every app.
