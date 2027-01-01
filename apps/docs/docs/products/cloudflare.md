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
| [Studio site](./www/index.md)     | TanStack Start | none        | none        | deployed             |
| [Links](./links/index.md)         | TanStack Start | `links`     | none        | deployed             |
| [Docs](./docs/index.md)           | TanStack Start | none        | none        | deployed             |
| [Hakurei](./hakurei/index.md)     | TanStack Start | none        | none        | deployed             |

## How a merge goes live

```mermaid
sequenceDiagram
  participant P as Pull request
  participant G as GitHub Actions
  participant C as Cloudflare
  P->>G: types, lint, tests, build
  Note over P: approved and merged
  Note over G: two hours after the last round
  G->>C: release-unstable moves up to main
  C->>C: build the apps that the change is in
  C->>C: apply new migrations to the live database
  C->>C: deploy
```

`release.yaml` on GitHub moves the branch `release-unstable` up to `main` when a
merge passed its checks and the last round was two hours ago or more. A merge
that comes sooner waits for the next one. Cloudflare builds and deploys from
`release-unstable`, with Workers Builds:

- A round brings all merges since the last one, in one build for each app. A
  build for each merge would need more than the free 3,000 minutes a month
- To go live at once, start `release.yaml` by hand on `main`. It runs the checks
  first when they haven't passed on that commit yet
- An app is built when its folder changes, or a package that it uses. A change
  of only its tests builds nothing
- An app with a database gets its new migrations first, in the same build. When
  one fails, the app isn't deployed
- The builds of an app run one after another. Those of several apps can run at
  the same time
- Other branches aren't built, nor are pull requests

`alchemy.run.ts` sets this up for every app with a `wrangler.jsonc`, from
`packages/config/src/app-builds.ts`. When an app starts to use another package,
or is new, [apply it again](../infrastructure/guides/change-cloud-resources.md#change-the-builds-of-the-web-apps).

To deploy an app yourself, or to go back, see
[Deploy a web app](../contributing/deploy-a-web-app.md).

## What describes an app

- **`wrangler.jsonc`**, in its folder: its name, address, database and files.
  The address is created when the app is deployed.
- **`alchemy.run.ts`**, at the root of the repository: the databases themselves,
  in Western Europe, the rule that holds back an address that floods the APIs,
  and the builds that deploy each app. See
  [Cloud](../infrastructure/cloud.md).
- **Secrets** are set with `wrangler secret put`, and are never in Git.

## Logs and traces

Logs and traces of every app are at Cloudflare, under its Worker. They don't go
to the studio's own [observability](../infrastructure/observability.md).

Open the Worker in Cloudflare, then **Observability**. The free plan keeps them
for seven days. Each line of the log is an object that can be filtered:

| To find                  | Filter                                    |
| ------------------------ | ----------------------------------------- |
| what is wrong            | `level` is `error`                        |
| one kind of error        | `exception.type`, such as `TransfertAway` |
| where in the code it was | read `exception.stacktrace`               |
| all that one request did | the trace with its `trace_id`             |

A trace has a span for each call, such as `getSortie`, with what it asked of the
database below it. When another app asked for it, `caller.trace_id` is the trace
in that app. The fields are those of OpenTelemetry. Names, emails, positions,
tokens and file names are not in them. How an app logs is in the README of
[`packages/telemetry`](https://github.com/shikanime-studio/websites/tree/main/packages/telemetry).

Fade has little to do in its Worker, so there is little to read.
The studio site and Docs only log which addresses were asked for.

The free plan takes 0.5 GB of logs and traces a day, for all apps together. Past
that, Cloudflare keeps nothing more until 00:00 UTC, and bills nothing.

### Issues

**Issues**, in Cloudflare's **Observability**, has each error once, with how
often it came, since when, and its trace. Mark one as resolved when it is
repaired: it opens again by itself if the error comes back. It is free while it
is in beta.

An issue is made of what an app logs as an error, of what nothing caught, and of
an answer of 500 or above. Its details go after seven days, and it stays in the
list.

### What breaks in a browser

The pages of an app tell its Worker, at `/api/failures`, of an error that nothing
caught, or that a page was replaced for. Its line in the log has the message
`Something failed in a browser` and the kind of the error, the places in the code
and `user_agent.name`, `user_agent.version` and `user_agent.os.name`. What the
error said is never sent, as it can name a person or a file. The
[privacy page](https://shikanime.studio/privacy) says so.

A place is one in the built file. To read it, build the app at the commit that
is deployed with `pnpm exec vite build --sourcemap`.
