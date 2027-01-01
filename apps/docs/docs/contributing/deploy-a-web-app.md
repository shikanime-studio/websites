---
position: 5
---

# Deploy a web app

Web apps are deployed from `main` every two hours. This guide is for changes to
a database, for deploying one yourself, and for going back.

## Before you begin

- [Set up your computer](./get-started.md).
- Log in to Cloudflare with `pnpm exec wrangler login`.

## Deploy by hand

This is for when a merge can't do it. In the app's folder:

1. Build the app, apply the migrations that its live database waits for, and
   deploy:

   ```sh
   pnpm build && pnpm db:migrate:remote && pnpm run deploy
   ```

   Leave out `db:migrate:remote` for an app without a database.

   `pnpm deploy`, without `run`, is another command of pnpm.

2. Open the app, and see that it works.

## Change a database

The tables are described with Drizzle, and each change is a file in
`migrations/`. In the next round, Cloudflare applies the new ones to the live
database, and then deploys the app, in one build. The builds of an app run one
after another.

1. Change `src/schema.ts`, and make the migration:

   ```sh
   pnpm db:generate
   ```

2. Try it on your computer:

   ```sh
   pnpm db:migrate:local
   ```

3. Say in the pull request what it does to the live database. Merging it is the
   go-ahead.

When a migration fails, it is undone, and the app isn't deployed. Mend it in a
new pull request.

To get back what a migration removed, take the database back to just before its
build, whose log has the time. What was saved since is lost. Cloudflare keeps
the last 7 days:

```sh
pnpm exec wrangler d1 time-travel restore <APP> --timestamp=<TIME>
```

A migration that drops something goes in a pull request of its own, after the
code that no longer uses it is live.

> **Caution:** Write a migration such that the old code still works with it. The
> old code runs on the changed database until the new code is live, and stays if
> the deployment fails.

## Set a secret

In the app's folder, run `pnpm exec wrangler secret put <NAME>`, and enter the
value. The names are on the app's **Develop** page.

## Go back

Revert the commit. An earlier version that you choose at Cloudflare helps at
once, but the next round that changes the app deploys `main` again. To have the
revert online at once, start `release.yaml` by hand on `main` after it's merged.
For machines and clusters, see
[Roll back a change](../infrastructure/guides/roll-back.md).

## What's next

- [Hosting on Cloudflare](../products/cloudflare.md)
