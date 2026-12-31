---
position: 5
---

# Deploy a web app

Most web apps are deployed when a change is merged. This guide is for those
that aren't, for changes to a database, and for going back.

## Before you begin

- [Set up your computer](./get-started.md).
- Log in to Cloudflare with `pnpm exec wrangler login`.

## Deploy by hand

[Boites](../products/boites/index.md), [Sorties](../products/sorties/index.md),
[Support](../products/support/index.md) and
[Transfert](../products/transfert/index.md) aren't deployed by a merge. In
the app's folder:

1. When there's a new migration, [apply it](#change-a-database).

2. Build and deploy:

   ```sh
   pnpm build && pnpm run deploy
   ```

   `pnpm deploy`, without `run`, is another command of pnpm.

3. Open the app, and see that it works.

The site of [Hakurei](../products/hakurei/index.md) isn't deployed by a merge
either. It's in `alchemy.run.ts`, so it's
[deployed with Alchemy](../products/hakurei/develop.md#deploy).

## Change a database

The tables are described with Drizzle, and each change is a file in
`migrations/`. A deployment doesn't apply them.

1. Change `src/schema.ts`, and make the migration:

   ```sh
   pnpm db:generate
   ```

2. Try it on your computer:

   ```sh
   pnpm db:migrate:local
   ```

3. Before you deploy the code that needs it, apply it to the live database:

   ```sh
   pnpm db:migrate:remote
   ```

> **Caution:** Write a migration such that the old code still works with it. The
> two run together until the new code is live.

## Set a secret

In the app's folder, run `pnpm exec wrangler secret put <NAME>`, and enter the
value. The names are on the app's **Develop** page.

## Go back

Revert the commit, or choose an earlier version of the Worker at Cloudflare. For
machines and clusters, see
[Roll back a change](../infrastructure/guides/roll-back.md).

## What's next

- [Hosting on Cloudflare](../products/cloudflare.md)
