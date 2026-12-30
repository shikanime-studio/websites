---
sidebar_position: 1
sidebar_label: Architecture
---

# Links architecture

Links is an app on TanStack Start whose pages are the same for everyone, so they
are written when it's built.

```mermaid
flowchart LR
  P["lib/profiles.ts"] --> R["routes/…language/handle"]
  ROOT["routes/__root"] --> R
  R -->|build| HTML[HTML]
  HTML --> W[Cloudflare Worker and assets]
  W -->|"/ goes elsewhere, 301"| S[shikanime.studio]
```

- `studioApp` of `packages/config` writes each of its `pages`, once for each
  language. They open as files. The Worker only answers `/`, the sitemap and
  addresses without a page.
- A small script in the head takes up the reader's theme and language before the
  first paint. The rest of the page works before React is there: the links are
  links, and the browser itself opens the list of apps and the settings.
- There is no database. A change to a link is a commit.
- The smile is a checkbox and CSS, without a script.
