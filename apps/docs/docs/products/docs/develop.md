---
sidebar_position: 2
sidebar_label: Develop
---

# Develop Docs

Run Docs on your computer, change it, and deploy it. The code is in
[`apps/docs`](https://github.com/shikanime-studio/websites/tree/main/apps/docs).
It's on TanStack Start with diagrams written in Mermaid, [like the other
apps](../shared-parts.md). To write a page, see
[Write documentation](../../contributing/documentation.md).

## Before you begin

[Set up your computer](../../contributing/get-started.md).

## Run it

```sh
pnpm dev                     # http://localhost:3104
pnpm check && pnpm lint && pnpm test
pnpm test:e2e
pnpm test:offline            # tries a build with the connection cut
pnpm build                   # fails on a broken link
```

## Add a section

Add a folder to `docs/` with an `index.md`, and an entry to
`src/data/sections.ts`, which feeds the navigation bar and the tabs of a phone.

## Add an example

An example is a React component without options, the default export of a file in
`src/components/examples`. A page shows it with an `example` block of code. See
[Add a component](../../design/contribute.md).

## Source map

| Path                        | What it holds                                     |
| --------------------------- | ------------------------------------------------- |
| `docs/`                     | the pages                                         |
| `src/data/sections.ts`      | the sections, in order                            |
| `src/lib/navigation.ts`     | sidebar, breadcrumbs, previous and next           |
| `src/lib/addresses.ts`      | the address of a page, and of a link              |
| `src/lib/broken-links.ts`   | what stops the build                              |
| `src/lib/text/`             | what the build makes of a Markdown file           |
| `src/lib/written-addresses.ts` | every page that the build writes               |
| `src/lib/reference/`        | what is read from the code of the packages        |
| `src/components/examples/`  | the live examples of the design system            |
| `src/components/drawings/`  | the drawings of the pages                         |
| `src/components/reference/` | tables of options, libraries, and example frames  |
| `src/routes/`               | the pages, the examples and the sitemap           |
| `src/hooks/`                | copying code, the part on show                    |
| `src/assets/site.css`       | how the lists around a page look                  |
| `public/_redirects`         | where the pages that moved are now                |
| `tests/e2e/reading.spec.ts` | what a reader does, tried on every page or on any |

## Deploy

Merging to `main` deploys it. By hand, in `apps/docs`:

```sh
pnpm build && pnpm run deploy
```
