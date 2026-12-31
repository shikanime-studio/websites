---
position: 2
label: Develop
---

# Develop Support

Run Support on your computer, change it, and deploy it. The code is in
[`apps/support`](https://github.com/shikanime-studio/websites/tree/main/apps/support).

## Before you begin

- [Set up your computer](../../contributing/get-started.md).
- To sign in, run [Accounts](../accounts/develop.md) on port 3101, and
  [register a client](../accounts/guides/register-an-app.md) named `support`,
  with `--own roles`.

## Run it

```sh
pnpm db:migrate:local
pnpm dev                     # http://localhost:3110
pnpm check && pnpm lint && pnpm test
pnpm test:e2e
pnpm build
```

To run it with Accounts, as the tests across apps do, use
`node scripts/start-studio.mjs support` in `apps/accounts`.

## Settings

| Name                     | Where                | Purpose                              |
| ------------------------ | -------------------- | ------------------------------------ |
| `BETTER_AUTH_SECRET`     | secret / `.dev.vars` | signs the sessions                   |
| `ACCOUNTS_CLIENT_SECRET` | secret / `.dev.vars` | the `support` client of Accounts     |
| `FEEDBACK_PACE`          | `wrangler.jsonc`     | how often one address or person may write|
| `VITE_SITE`              | build, optional      | the address of the site              |
| `VITE_ACCOUNTS_SITE`     | build, optional      | the address of Accounts              |

## Show the form in an app

```tsx
import { Feedback } from "@shikanime-studio/foundation/feedback";

<Feedback app="fade" />;
```

It draws a section with the id `feedback`, and sends to Support from the page
that it is on. Who is signed in is known by their account. For
an app that Support doesn't know, add it to `subjects` in
`packages/support-sdk/src/feedback.ts`.

## Change a limit

Each limit has a usual value and the name of a variable in `src/lib/policy.ts`.
Change the usual value there, or set the variable in `vars` of `wrangler.jsonc`:

```jsonc
"vars": { "TICKETS_OPENED_MOST": "200", "TICKET_KEPT_FOR": "90 days" },
```

A value that makes no sense fails each call that needs it, with the name of the
variable in the log. The privacy page says how long tickets are kept, so
`TICKET_KEPT_FOR` changes with it.

## Source map

| Path                          | What it holds                                         |
| ----------------------------- | ----------------------------------------------------- |
| `packages/support-sdk`        | the requests, as schemas                              |
| `src/platform.ts`             | all that comes from Cloudflare                        |
| `src/lib/policy.ts`           | the limits and times, each with its variable          |
| `src/lib/tickets/tickets.ts`  | opens, reads, answers and closes tickets              |
| `src/lib/tickets/helpers.ts`  | asks Accounts who may treat tickets                   |
| `src/lib/tickets/told.ts`     | the lines in the bell of both sides                   |
| `src/rpc/feedback.ts`         | the call that pages of other apps make                |
| `src/rpc/handlers.ts`         | the calls of its own pages                            |
| `src/routes/index.tsx`        | the form, for the app in `?about=`, and one's tickets |
| `src/routes/tickets/$id.tsx`  | a ticket, for who wrote it                            |
| `src/routes/inbox.tsx`        | everyone's, for helpers: `?show=` and `?whose=`       |
| `src/i18n/messages.ts`        | the texts in English, French and Japanese             |

## Deploy

The first time, in this order:

1. Make the database `support`, and put its id in `wrangler.jsonc`.
2. Run `pnpm db:migrate:remote`.
3. [Register the client](../accounts/guides/register-an-app.md) in the live
   Accounts, with `--own roles`, once Accounts answers `whoMay`.
4. Set both secrets with `wrangler secret put`.
5. Run `pnpm run build` and `pnpm run deploy`.
6. Each helper signs in to Support once. Before that, the bell can't tell them.

Later changes are deployed when they are merged, after their migrations: see
[Change a database](../../contributing/deploy-a-web-app.md#change-a-database).
