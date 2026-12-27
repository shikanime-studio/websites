---
sidebar_position: 3
sidebar_label: Architecture
---

# Links: architecture

```mermaid
flowchart LR
  P["pages/…language/name/index.astro"] --> PROFILE[Profile]
  PROFILE --> LIST[LinkList]
  P --> LAYOUT[BaseLayout]
  P -->|build| HTML[HTML]
  HTML --> W[Cloudflare Worker and assets]
  W -->|"/ goes elsewhere, 301"| S[shikanime.studio]
```

- Each page is rendered when the site is built. The Worker only answers `/` and
  `robots.txt`.
- There is no database. A change to a link is a commit.
- The smile is a checkbox and CSS, without a script.
