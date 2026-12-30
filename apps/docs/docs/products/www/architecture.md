---
sidebar_position: 1
sidebar_label: Architecture
---

# Studio site architecture

The studio site is made ahead of time, and works without scripts.

```mermaid
flowchart LR
  DATA[sections, products] --> PAGES[TanStack Start pages]
  DESIGN[packages/design: look, parts, list of apps] --> PAGES
  PAGES -->|build| HTML[HTML, CSS, scripts]
  HTML --> EDGE[Cloudflare Worker and assets]
  EDGE --> B[Browser] -->|after a yes| MP[Mixpanel]
```

- **Made ahead of time.** Every page is written when the site is built, once in
  each language. The Worker answers only what has no file: the sitemap, and an
  address without a page.
- **The page works without scripts.** Sections have an address, and the header
  links to them. React then marks the section on show, sets the theme, and
  shows the description of the app that is chosen.
- **One list of apps.** `packages/design/src/apps.ts` feeds this page and the
  header of the apps. An app without a description here does not pass
  the type check.
- **The scroll position is the truth.** The section that crosses the middle of
  the window is the current one, whether it was reached by link or scrolling.
- **No flash.** A line in the head sets the chosen theme before the first paint.
