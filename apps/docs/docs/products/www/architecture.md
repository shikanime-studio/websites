---
sidebar_position: 3
sidebar_label: Architecture
---

# Studio site: architecture

```mermaid
flowchart LR
  DATA[sections, projects, products] --> PAGES[Astro pages]
  DESIGN[packages/design: look, parts, list of apps] --> PAGES
  PAGES -->|build| HTML[HTML, CSS, two small scripts]
  HTML --> EDGE[Cloudflare Worker and assets]
  EDGE --> B[Browser] --> MP[Mixpanel]
```

- **Made ahead of time.** The page and the 404 page are rendered when the site
  is built. Only `robots.txt` is answered by the Worker.
- **The page works without scripts.** Sections have an address, and the header
  links to them. The scripts mark the section on show, switch light and dark,
  copy the email address, and show the description of the app that is chosen.
- **One list of apps.** `packages/design/src/apps.ts` feeds this page and the
  header and footer of the apps. An app without a description here does not pass
  the type check.
- **The scroll position is the truth.** The section that crosses the middle of
  the window is the current one, whether it was reached by link or scrolling.
- **No flash.** A line in the head sets light or dark before the first paint.
