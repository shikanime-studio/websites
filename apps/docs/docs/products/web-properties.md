---
sidebar_position: 3
---

# Products

Shikanime Studio has nine web apps, all built in the `shikanime-studio/websites`
pnpm monorepo and served by Cloudflare. Each has three pages here: how to use
it, how to work on it, and how it is built.

| App                        | Address                    | What it is                                   | Built with            | On a merge to `main` |
| -------------------------- | -------------------------- | -------------------------------------------- | --------------------- | -------------------- |
| [Studio site](./www/)      | shikanime.studio           | The studio's site                            | Astro                 | deployed             |
| [Links](./links/)          | links.shikanime.studio     | Pages of links                               | Astro                 | deployed             |
| [Fade](./fade/)            | fade.shikanime.studio      | Photo editor                                 | TanStack Start        | deployed             |
| [Reiya](./reiya/)          | reiya.shikanime.studio     | Merch, artists and conventions               | TanStack Start, D1    | deployed             |
| [Hikari](./hikari/)        | hikari.shikanime.studio    | Cosplay photoshoots, until Sorties replaces it | TanStack Start, D1, R2 | deployed           |
| [Accounts](./accounts/)    | accounts.shikanime.studio  | One sign-in for every app                    | TanStack Start, D1    | deployed             |
| [Transfert](./transfert/)  | transfert.shikanime.studio | Sends files with a link that expires         | TanStack Start, D1, R2 | by hand             |
| [Sorties](./sorties/)      | not live yet               | Photoshoots and days out, planned on one link | TanStack Start, D1, R2 | by hand            |
| [Docs](./docs/)            | docs.shikanime.studio      | This book                                    | Docusaurus            | deployed             |

Every app has its own `wrangler.jsonc`. Those that are deployed on a merge go
through Workers Builds. The others need
`pnpm build && pnpm run deploy` in their folder.

## What the apps share

The TanStack Start apps are put together the same way:

- **Reading and writing** goes through Effect: a contract with schemas, handlers
  on the server, atoms in the page.
- **Sign-in** is asked of [Accounts](./accounts/), and each app keeps its own
  session.
- **The look** comes from `packages/design`, on Astryx components. So do the
  header, with its **Apps** key that leads to the other apps, and the footer.
  Fade's editor has the header only.
- **The list of apps** in that header and footer is
  `packages/design/src/apps.ts`. The studio site reads it too. An app joins it
  when it is online.
- **Moving between pages** never loads the app again: links go through the
  `RouterLink` of `packages/design/router`. An open item or tab is in the
  address, so it survives a refresh, and going back closes an open item. Only
  signing out loads the app again, so that nothing stays in memory.
- **The database** is D1 through Drizzle, with migrations in `migrations/`. In
  every app but Sorties, `pnpm db:migrate` changes the local database, and
  `pnpm db:migrate --remote` the live one. In Sorties, `pnpm db:migrate` changes
  the live one.

## The other product

One product lives outside this table:

| Product  | Where                               | What it is                               |
| -------- | ----------------------------------- | ---------------------------------------- |
| hakurei  | `shikanime-studio/hakurei` repo     | The MMO — see [Hakurei](./hakurei)      |

## Monorepo schema

```mermaid
flowchart LR
  subgraph repo["websites (pnpm workspace)"]
    subgraph apps
      WWW[www]
      LINKS[links]
      FADE[fade]
      REIYA[reiya]
      HIKARI[hikari]
      SORTIES[sorties]
      TRANSFERT[transfert]
      ACCOUNTS[accounts]
      DOCS[docs]
    end
    subgraph packages
      DESIGN[design]
      FLAGS[flags]
      IMAGES[images]
      PREVIEW[preview]
    end
    CATALOG[pnpm-workspace.yaml catalogs]
  end
  apps -->|dependency| packages
  apps --> CATALOG
  subgraph cf["Cloudflare"]
    BUILD[Workers Builds on main]
    EDGE[edge custom domains]
  end
  repo -->|git push main| BUILD --> EDGE
```

## Dependency catalogs

Versions are centralized in `pnpm-workspace.yaml` catalogs — an ESLint
rule enforces it, so apps never pin plain specifiers:

| Catalog   | Holds                                                         |
| --------- | ------------------------------------------------------------- |
| `build`   | astro, vite, tailwind, lightningcss, sharp, cloudflare adapters |
| `runtime` | react, tanstack, better-auth, docusaurus, zod                 |
| `lint`    | @antfu/eslint-config, eslint plugins                          |
| `types`   | typescript, @types/*                                          |
| `test`    | vitest, playwright                                            |
| `script`  | tsx, drizzle-kit, better-sqlite3, faker                       |
| `infra`   | wrangler                                                      |
| `format`  | prettier-plugin-astro                                         |

`trustPolicy: no-downgrade` blocks packages whose newer version lost
provenance evidence. Exceptions are explicit in `trustPolicyExclude`.

## CI and deploy

CI runs `pnpm/integration` — check, lint, build — plus a treefmt gate.
Verify a deploy by the build log's `Uploaded`/`Deployed` lines — never
by the green check alone. A wrong path filter exits green while
building nothing. Filter by package name `--filter
@shikanime-studio/<x>`, not directory.

```mermaid
sequenceDiagram
  participant D as dev with a jj branch
  participant GH as GitHub
  participant CI as integration workflow
  participant W as Workers Builds
  D->>GH: PR feat/x
  GH->>CI: javascript.yaml + nix.yaml + CodeQL
  CI-->GH: green
  Note over GH: squash merge to main
  GH->>W: build trigger, path-filtered
  W->>W: pnpm install, build, upload assets
  W-->>D: verify Uploaded and Deployed in log
```
