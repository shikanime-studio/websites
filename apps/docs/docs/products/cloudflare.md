---
position: 4
label: Hosting on Cloudflare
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
| [Fade](./fade/index.md)           | TanStack Start | `fade`      | none        | deployed             |
| [Transfert](./transfert/index.md) | TanStack Start | `transfert` | `transfert` | deployed             |
| [Sorties](./sorties/index.md)     | TanStack Start | `sorties`   | `sorties`   | deployed             |
| [Reiya](./reiya/index.md)         | TanStack Start | `reiya`     | none        | deployed             |
| [Accounts](./accounts/index.md)   | TanStack Start | `accounts`  | none        | deployed             |
| [Boites](./boites/index.md)       | TanStack Start | `boites`    | `boites`    | deployed             |
| [Support](./support/index.md)     | TanStack Start | `support`   | none        | deployed             |
| [Studio site](./www/index.md)     | TanStack Start | none        | none        | deployed             |
| [Links](./links/index.md)         | TanStack Start | none        | none        | deployed             |
| [Docs](./docs/index.md)           | TanStack Start | none        | none        | deployed             |
| [Hakurei](./hakurei/index.md)     | TanStack Start | none        | none        | by hand, with Alchemy |

## How a merge goes live

```mermaid
sequenceDiagram
  participant P as Pull request
  participant G as GitHub Actions
  participant C as Cloudflare
  P->>G: types, lint, tests, build
  Note over P: approved and merged
  P->>G: main changed, or an hour went by
  G->>C: which commit is live, and which migrations?
  G->>C: build and deploy the apps that are behind
```

What is live follows `main`, through `deploy.yaml`, a GitHub Action:

- It looks after each merge and once an hour, so a deploy that failed, or an
  older version that someone chose at Cloudflare, is put right by itself
- Each version is tagged with the last commit that changes the app. Only an app
  whose live version has another tag is built and deployed
- When several changes are merged meanwhile, they go live together
- An app whose live database waits for a migration is held back, with a warning
  on the run. It goes live within an hour after the migration is applied

GitHub Actions costs nothing in a public repository. Workers Builds builds one
app at a time, with 3,000 free minutes a month, which isn't enough for
all of them. Hakurei is still deployed with Alchemy.

To deploy an app yourself, or to go back, see
[Deploy a web app](../contributing/deploy-a-web-app.md).

## What describes an app

- **`wrangler.jsonc`**, in its folder: its name, address, database and files.
  The address is created when the app is deployed.
- **`alchemy.run.ts`**, at the root of the repository: the databases themselves,
  in Western Europe, the rule that holds back an address that floods the APIs,
  and the whole Worker of the site of Hakurei. See
  [Cloud](../infrastructure/cloud.md).
- **Secrets** are set with `wrangler secret put`, and are never in Git.

## Logs and traces

Logs and traces of every app are at Cloudflare, under its Worker. They don't go
to the studio's own [observability](../infrastructure/observability.md).

Open the Worker in Cloudflare, then **Observability**. The free plan keeps them
for seven days. Each line of the log is an object that can be filtered:

| To find                          | Filter                                   |
| -------------------------------- | ---------------------------------------- |
| what is wrong                    | `level` is `error`                       |
| one kind of error                | `exception.type`, such as `TransfertAway` |
| where in the code it was         | read `exception.stacktrace`              |
| all that one request did         | the trace that the line is in            |

A trace has a span for each call, such as `getSortie`, next to what it asked of
the database. The fields are those of OpenTelemetry. Names, emails, positions,
tokens and file names are not in them. How an app logs is in the README of
[`packages/telemetry`](https://github.com/shikanime-studio/websites/tree/main/packages/telemetry).

Fade and Links have little to do in their Workers, so there is little to read.
The studio site and Docs only log which addresses were asked for.

### What breaks in a browser

The pages of an app tell its Worker, at `/api/failures`, of an error that nothing
caught, or that a page was replaced for. Its line in the log has the message
`Something failed in a browser`, the kind of the error, the places in the code
and `user_agent.name`, `user_agent.version` and `user_agent.os.name`. What the
error said is never sent, as it can name a person or a file. The
[privacy page](https://shikanime.studio/privacy) says so.

A place is one in the built file. To read it, build the app at the commit that
is deployed with `pnpm exec vite build --sourcemap`.
