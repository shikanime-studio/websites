---
position: 5
---

# Deploy a web app

Web apps are deployed when a change is merged. This guide is for changes to a
database, for deploying one yourself, and for going back.

## Before you begin

- [Set up your computer](./get-started.md).
- Log in to Cloudflare with `pnpm exec wrangler login`.

## Deploy by hand

This is for when a merge can't do it. In the app's folder:

1. See that no migration waits: `pnpm db:pending`. When one does,
   [apply it](#change-a-database).

2. Build and deploy:

   ```sh
   pnpm build && pnpm run deploy
   ```

   `pnpm deploy`, without `run`, is another command of pnpm.

3. Open the app, and see that it works.

## Change a database

The tables are described with Drizzle, and each change is a file in
`migrations/`. A deployment never applies them. An app isn't deployed while one
waits: its build at Cloudflare fails, and says which.

1. Change `src/schema.ts`, and make the migration:

   ```sh
   pnpm db:generate
   ```

2. Try it on your computer:

   ```sh
   pnpm db:migrate:local
   ```

3. Before the code that needs it is deployed, apply it to the live database:

   ```sh
   pnpm db:migrate:remote
   ```

4. If the app was held back, open its Worker at Cloudflare, then the newest build
   under **Deployments**, and press **Retry build**.

A migration that drops something goes in a pull request of its own, after the
code that no longer uses it is live.

> **Caution:** Write a migration such that the old code still works with it. The
> two run together until the new code is live.

## Set a secret

In the app's folder, run `pnpm exec wrangler secret put <NAME>`, and enter the
value. The names are on the app's **Develop** page.

## Go back

Revert the commit. An earlier version that you choose at Cloudflare helps at
once, but the next merge that changes the app deploys `main` again. For
machines and clusters, see
[Roll back a change](../infrastructure/guides/roll-back.md).

## What's next

- [Hosting on Cloudflare](../products/cloudflare.md)
