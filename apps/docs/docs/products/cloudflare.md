---
sidebar_position: 4
sidebar_label: Hosting on Cloudflare
---

# Hosting on Cloudflare

Every web app is a Worker at Cloudflare, or plain files that Cloudflare serves.
None of them uses the studio's own [machines](../infrastructure/index.md).

```mermaid
flowchart LR
  B[Browser] --> E[Cloudflare]
  E --> F[Files of the app]
  E --> W[Worker of the app]
  W --> D[(D1: records)]
  W --> R[(R2: files)]
  W -->|sign-in| A[Worker: accounts]
```

| App                               | Built with     | Database    | Files       | On a merge to `main` |
| --------------------------------- | -------------- | ----------- | ----------- | -------------------- |
| [Fade](./fade/index.md)           | TanStack Start | none        | none        | deployed             |
| [Transfert](./transfert/index.md) | TanStack Start | `transfert` | `transfert` | by hand              |
| [Sorties](./sorties/index.md)     | TanStack Start | `sorties`   | `sorties`   | by hand              |
| [Reiya](./reiya/index.md)         | TanStack Start | `reiya`     | none        | deployed             |
| [Accounts](./accounts/index.md)   | TanStack Start | `accounts`  | none        | deployed             |
| [Boites](./boites/index.md)       | a Worker alone | `boites`    | `boites`    | by hand, not live yet |
| [Studio site](./www/index.md)     | Astro          | none        | none        | deployed             |
| [Links](./links/index.md)         | Astro          | none        | none        | deployed             |
| [Docs](./docs/index.md)           | Astro          | none        | none        | deployed             |
| [Hakurei](./hakurei/index.md)     | Astro          | none        | none        | by hand              |

## How a merge goes live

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

To deploy an app yourself, or to go back, see
[Deploy a web app](../contributing/deploy-a-web-app.md).

## What describes an app

- **`wrangler.jsonc`**, in its folder: its name, address, database and files.
  The address is created when the app is deployed.
- **`alchemy.run.ts`**, at the root of the repository: the databases themselves,
  in Western Europe. See [Cloud](../infrastructure/cloud.md).
- **Secrets** are set with `wrangler secret put`, and are never in Git.

## Logs and traces

Logs and traces of every app are at Cloudflare, under its Worker. They don't go
to the studio's own [observability](../infrastructure/observability.md).
