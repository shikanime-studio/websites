# Sorties

Going out together, planned on one link: say what it is, send the link, and
choose a date that everyone has free. It replaces
[Hikari](../hikari/README.md), and does all that Hikari did for cosplay shoots.

It is meant to live at <https://sorties.shikanime.studio>. It is not deployed
yet: see [Taking over from Hikari](#taking-over-from-hikari).

- Outings of any kind, and photoshoots, which add a photographer, a cast and
  delivered photos.
- Finds a time that is free in everyone's Google Calendar. Only busy times are
  read, never what they are for.
- Anyone with the link can follow, without an account.

## Run it

```sh
pnpm install             # once, at the root of the repository
pnpm db:migrate:local
pnpm dev                 # http://localhost:3107
pnpm check && pnpm lint
pnpm test                # Vitest
pnpm test:e2e            # Playwright, without an account or a network
```

Its database and bucket are shared with Hikari, which is live. A migration must
keep both apps working.

## Documentation

- [Using Sorties](../docs/docs/products/sorties/index.md)
- [Technical](../docs/docs/products/sorties/technical.md): settings, routes,
  where things are
- [Architecture](../docs/docs/products/sorties/architecture.md): the data, the
  steps, finding a date, rights

## Taking over from Hikari

Each step needs the owner of the accounts. Nothing changes for visitors
before step 5.

1. Register the client `sorties` on the Accounts Center, with the redirect
   `https://sorties.shikanime.studio/api/auth/callback/accounts`, and add
   `https://sorties.shikanime.studio/api/auth/callback/google` to the Google
   OAuth client. Google calls the two calendar permissions sensitive: until
   it has verified the app, only 100 test users named in the console can
   connect a calendar. Everything else works without.
2. Set `BETTER_AUTH_SECRET`, `ACCOUNTS_CLIENT_SECRET` and `GOOGLE_CLIENT_SECRET`
   on the Worker `sorties`.
3. `pnpm db:migrate:remote` adds the planner to the live database.
4. `pnpm run deploy`, then sign in on sorties.shikanime.studio and open an
   existing shoot.
5. Redirect `hikari.shikanime.studio/*` to the same path on
   `sorties.shikanime.studio`. Links that were shared (`/s/…`) and
   `/commissions/…` keep working.
6. Point the Accounts Center at Sorties and remove `apps/hikari`.

Until step 5, going back means doing nothing: Hikari still runs.
