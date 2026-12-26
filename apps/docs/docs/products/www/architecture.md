---
sidebar_position: 3
sidebar_label: Architecture
---

# Studio site: architecture

```mermaid
flowchart LR
  DATA[slides.ts, products.ts] --> PAGES[Astro pages]
  DESIGN[packages/design: tokens and parts] --> PAGES
  PAGES -->|build| HTML[HTML, CSS, two small scripts]
  HTML --> EDGE[Cloudflare Worker and assets]
  EDGE --> B[Browser] --> MP[Mixpanel]
```

- **Made ahead of time.** The page and the 404 page are rendered when the site
  is built. Only `robots.txt` is answered by the Worker.
- **The page works without scripts.** Slides are sections with an address, and
  the numbers are links to them. The scripts add the keys, the counter and the
  buttons.
- **One source for the slides.** `slides.ts` feeds the side numbers, the counter
  and the keys, and property tests check that no key leaves the deck.
- **The scroll position is the truth.** The slide that crosses the middle of the
  window is the current one, whether it was reached by key, link or scrolling.
- **No flash.** A line in the head sets light or dark before the first paint.
