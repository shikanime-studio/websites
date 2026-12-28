---
sidebar_position: 1
sidebar_label: Architecture
---

# Docs architecture

Docs is a static site, made from Markdown files.

```mermaid
flowchart LR
  MD[Markdown in docs/] --> P[Astro pages]
  DESIGN[packages/design: look, parts, list of apps] --> P
  P -->|build| S[Static files]
  S --> C{Every link leads somewhere?}
  C -->|yes| A[Cloudflare static assets]
  C -->|no| X[The build stops]
```

- **The same stack as the [studio site](../www/architecture.md).** Pages are
  Astro, and the header, colors and tabs come from `packages/design`.
- **There is no Worker code.** No page depends on who asks for it, so Cloudflare
  only serves files. An address without a page gets the 404 page.
- **The files are the navigation.** Folders, `index.md` and `sidebar_position`
  give the sidebar, the breadcrumbs, and the previous and next page.
- **Links are written from file to file** and turned into addresses when the
  site is built. The build then reads its own pages, and stops at a link to a
  page or a heading that is not there.
- **A page works without scripts.** They only switch light and dark, copy code,
  mark the part of the page on show and draw the diagrams.
- **Diagrams are drawn in the browser**, in the colors that are on. Mermaid only
  loads on a page that has one.
