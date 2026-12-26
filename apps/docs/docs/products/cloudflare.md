---
sidebar_position: 2
sidebar_label: Where the apps run
---

# Where the apps run

Every web app is a Worker at Cloudflare, or plain files that Cloudflare serves.
None of them uses the studio's own [machines](../infrastructure/).

```mermaid
flowchart LR
  B[Browser] --> E[Cloudflare]
  E --> F[Files of the app]
  E --> W[Worker of the app]
  W --> D[(D1: records)]
  W --> R[(R2: files)]
  W -->|sign-in| A[Worker: accounts]
```

| App                       | Built with     | Database            | Files           | On a merge to `main` |
| ------------------------- | -------------- | ------------------- | --------------- | -------------------- |
| [Fade](./fade/)           | TanStack Start | none                | none            | deployed             |
| [Transfert](./transfert/) | TanStack Start | `transfert`         | `transfert`     | by hand              |
| [Sorties](./sorties/)     | TanStack Start | `hikari`            | `hikari`        | by hand              |
| [Hikari](./hikari/)       | TanStack Start | `hikari`            | `hikari`        | deployed             |
| [Reiya](./reiya/)         | TanStack Start | `reiya`             | none            | deployed             |
| [Accounts](./accounts/)   | TanStack Start | `accounts`          | none            | deployed             |
| [Studio site](./www/)     | Astro          | none                | none            | deployed             |
| [Links](./links/)         | Astro          | none                | none            | deployed             |
| [Docs](./docs/)           | Docusaurus     | none                | none            | deployed             |

## From a merge to the page

```mermaid
sequenceDiagram
  participant P as Pull request
  participant G as GitHub Actions
  participant W as Workers Builds
  participant C as Cloudflare
  P->>G: types, lint, tests, build
  P->>W: build, without putting it live
  Note over P: approved and merged
  P->>W: main changed
  W->>C: build and deploy each app
```

For the two apps that are deployed by hand, in their folder:

```sh
pnpm build && pnpm run deploy
```

`pnpm deploy`, without `run`, is another command of pnpm.

**To go back**, revert the commit, or choose an earlier version of the Worker at
Cloudflare.

## What describes an app

- **`wrangler.jsonc`**, in its folder: its name, address, database and files.
  The address is created when the app is deployed.
- **`alchemy.run.ts`**, at the root of the repository: the databases themselves,
  in Western Europe. See [Cloud](../infrastructure/cloud).
- **Secrets** are set with `wrangler secret put`, and are never in Git.

## Changing a database

The tables are described with Drizzle, and each change is a file in
`migrations/`. A deployment does **not** apply them:

| Command                    | In every app but Sorties | In Sorties        |
| -------------------------- | ------------------------ | ----------------- |
| `pnpm db:migrate`          | the local database       | the live database |
| `pnpm db:migrate --remote` | the live database        | not needed        |

Apply a migration before the code that needs it, and keep it such that the old
code still works with it.

## Looking at what happens

Logs and traces of every app are at Cloudflare, under its Worker. They don't go
to the studio's own [observability](../infrastructure/observability).
