# Sorties

Going out together, planned on one link: say what it is, send the link, and
choose a date that everyone has free.

**Live:** <https://sorties.shikanime.studio>

- Outings of any kind, and photoshoots, which add a photographer, a cast and
  delivered photos.
- Shares files of any kind with the people on a sortie, through
  [Transfert](../transfert/README.md), for a week or in a folder that stays and
  that Fade opens.
- Invites people by name: those of earlier sorties, and those who agreed to it
  in [Accounts](../accounts/README.md). Anyone else by email address.
- Finds a time that is free in everyone's Google Calendar. Only busy times are
  read, never what they are for.
- Shows on one map where everyone is on the day, as they move, for who chooses to
  share it. Positions are never stored.
- Tells people what is new, in the bell of every studio app.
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

## Documentation

- [Using Sorties](./guide/index.md)
- [Developing it](../docs/docs/products/sorties/develop.md): settings, routes,
  where things are
- [Architecture](../docs/docs/products/sorties/architecture.md): the data, the
  steps, finding a date, rights

## Deploy

Merging does not deploy it. `pnpm db:migrate:remote` when there is a new
migration, then `pnpm build && pnpm run deploy`.

Sending files, finding people and making projects in Fade need the permission of
Accounts, on the client `sorties`. Run in `apps/accounts`, once Transfert is
migrated and deployed, and before Sorties is:

```sh
callback=https://sorties.shikanime.studio/api/auth/callback
node scripts/register-client.mjs --id sorties --name Sorties \
  --redirect "$callback/accounts" --redirect "$callback/accounts-transfert" \
  --redirect "$callback/accounts-people" \
  --redirect "$callback/accounts-fade-project-making" \
  --uses transfert --uses people --uses fade-project-making
```

Sorties keeps its secret. Until then, only these three do not work.
