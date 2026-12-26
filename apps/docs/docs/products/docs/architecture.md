---
sidebar_position: 3
sidebar_label: Architecture
---

# Docs: architecture

```mermaid
flowchart LR
  MD[Markdown in docs/] --> D[Docusaurus]
  T[packages/design: tokens.css] --> CSS[custom.css] --> D
  D -->|build| S[Static files]
  S --> A[Cloudflare static assets]
```

- There is no Worker code: Cloudflare only serves files.
- **An address without a page** shows the front page's files, and the script
  then says that the page was not found.
- **The colors come from `packages/design`.** `custom.css` only says which of
  them Docusaurus uses where.
- **Broken links stop the build**, so a page that moves can't leave dead links
  behind.
