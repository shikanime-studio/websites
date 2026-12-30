# Support

Where people tell the studio what they think of its apps, and where its admins
read and answer it.

**Address:** <https://support.shikanime.studio>, not live yet

- A form for the whole studio or one app, which every other app can show too.
- No account needed. Who wants an answer leaves an email address.
- A page for admins of Accounts, with a line in the bell when someone writes.
- In English, French and Japanese.

## Run it

```sh
pnpm install             # once, at the root of the repository
pnpm db:migrate:local
pnpm dev                 # http://localhost:3110
pnpm check && pnpm lint
pnpm test                # Vitest
pnpm test:e2e            # Playwright
```

Signing in needs [Accounts](../accounts/README.md) on port 3101, and two secrets
in `.dev.vars`: `BETTER_AUTH_SECRET` and `ACCOUNTS_CLIENT_SECRET`. To run both as
the browser tests do, use `node scripts/start-studio.mjs support` in
`apps/accounts`.

## Documentation

- [Using Support](./guide/index.md)
- [Developing it](../docs/docs/products/support/develop.md): settings, where
  things are, going live
- [Architecture](../docs/docs/products/support/architecture.md): the way of
  feedback, the data, who may read it
