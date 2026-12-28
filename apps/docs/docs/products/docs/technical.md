---
sidebar_position: 2
sidebar_label: Technical
---

# Docs: technical

The code is in
[`apps/docs`](https://github.com/shikanime-studio/websites/tree/main/apps/docs).
It is an Astro site with Mermaid diagrams, set up like the
[studio site](../www/technical).

## Commands

```sh
pnpm dev                     # http://localhost:3104
pnpm check && pnpm lint && pnpm test
pnpm test:e2e
pnpm test:offline            # tries a build with the connection cut
pnpm build                   # fails on a broken link
```

## Write a page

- Add a `.md` file to a folder of `docs/`. The sidebar finds it by itself, and
  `sidebar_position` sets its place.
- Link to other pages by path, such as `../services/inference`, so that the
  build checks them.
- When a page moves, add its old address to `public/_redirects`, with and
  without its last slash.
- **The site is public.** Leave out secrets, addresses inside the network and
  security problems that are not fixed.
- Avoid numbers that change by themselves, such as how many services there are.
- Draw with a `mermaid` code block.
- Begin with one `#` title. The page takes its name from it, and its description
  from the first paragraph.
- A new folder needs an `index.md`, which opens it.

A new section needs a folder and an entry in `src/data/sections.ts`, which feeds
the navigation bar and the tabs of a phone.

## Where things are

| Path                        | What it holds                                     |
| --------------------------- | ------------------------------------------------- |
| `docs/`                     | the pages                                         |
| `src/data/sections.ts`      | the sections, in order                            |
| `src/lib/navigation.ts`     | sidebar, breadcrumbs, previous and next           |
| `src/lib/addresses.ts`      | the address of a page, and of a link              |
| `src/lib/broken-links.ts`   | what stops the build                              |
| `src/pages/`                | the frame around a page, and the 404 page         |
| `src/scripts/`              | diagrams, copying code, the part on show          |
| `src/assets/prose.css`      | how Markdown looks                                |
| `public/_redirects`         | where the pages that moved are now                |
| `tests/e2e/reading.spec.ts` | what a reader does, tried on every page or on any |

## Deploy

Merging to `main` deploys it. By hand, in `apps/docs`:

```sh
pnpm build && pnpm run deploy
```
