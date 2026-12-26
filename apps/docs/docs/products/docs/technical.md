---
sidebar_position: 2
sidebar_label: Technical
---

# Docs: technical

The code is in
[`apps/docs`](https://github.com/shikanime-studio/websites/tree/main/apps/docs).
It is a Docusaurus 3 site with Mermaid diagrams.

## Commands

```sh
pnpm dev                     # http://localhost:3000
pnpm lint && pnpm test
pnpm test:e2e
pnpm build                   # fails on a broken link
```

## Write a page

- Add a `.md` file to a folder of `docs/`. The sidebar finds it by itself, and
  `sidebar_position` sets its place.
- Link to other pages by path, such as `../services/inference`, so that the
  build checks them.
- When a page moves, add its old address to `static/_redirects`, with and
  without its last slash.
- **The site is public.** Leave out secrets, addresses inside the network and
  security problems that are not fixed.
- Avoid numbers that change by themselves, such as how many services there are.
- Draw with a `mermaid` code block.
- Docusaurus reads Markdown as MDX: put `<` and `{` in code.

A new section needs a folder, an entry in `sidebars.ts` and one in the
navigation bar of `docusaurus.config.ts`.

## Where things are

| Path                   | What it holds                                        |
| ---------------------- | ---------------------------------------------------- |
| `docs/`                | the pages                                            |
| `sidebars.ts`          | one sidebar for each section                         |
| `docusaurus.config.ts` | title, navigation bar, plugins                       |
| `static/_redirects`    | where the pages that moved are now                   |
| `src/css/custom.css`   | the studio's look, given to Docusaurus's own theme   |

## Deploy

Merging to `main` deploys it. By hand, in `apps/docs`:

```sh
pnpm build && pnpm run deploy
```
