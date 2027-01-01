---
position: 1
label: Architecture
---

# Docs architecture

Docs is a static site, made from Markdown files.

```mermaid
flowchart LR
  MD[Markdown in docs/] --> P[TanStack Start pages]
  README[README.md of each package] --> P
  CODE[Code and comments of the packages] --> P
  DESIGN[packages/design: look, parts, list of apps] --> P
  P -->|build| S[Static files]
  S --> C{Every link leads somewhere?}
  C -->|yes| A[Cloudflare static assets]
  C -->|no| X[The build stops]
```

- **The same stack as [every app](../shared-parts.md).** Pages are React on
  TanStack Start, and the header, colors and tabs come from `packages/design`.
- **There is no Worker code.** Every page is written when the site is built. No
  page depends on who asks for it, so Cloudflare only serves files, which costs
  nothing. An address without a page gets the 404 page.
- **A page is there before React is.** The browser shows the written page, then
  loads its text again as a file of its own, which the next pages need too. From
  there on, a link changes the page without loading the site again.
- **The files are the navigation.** Folders, `index.md` and `position`
  give the list of pages, the path, and the previous and next page. The guides
  of the apps work the same way, with the same code and layout.
- **A library's page is its README**, with a reference below it. TypeScript reads
  the packages when the site is built, so a name or a comment that changes in the
  code changes here too.
- **An example is a page of its own** in a frame, so that a component gets the
  look of an app, and the width of a phone where that matters. Search engines
  aren't told of these pages.
- **Links are written from file to file** and turned into addresses when the
  site is built. The build then reads its own pages, and stops at a link to a
  page or a heading that is not there.
- **The search has no server.** The names of all pages and their headings are a
  file of the build, which a browser asks for when someone first searches. What
  the pages say is a second one, so that names are found before it is there. The
  window and the line are those of every app.
- **A page works without scripts.** They only switch light and dark, search, copy
  code, mark the part of the page on show and run the examples.
- **Diagrams are drawn when the site is built**, and are part of the page. So
  nothing loads for them, and they take the colors that are on from the styles.
