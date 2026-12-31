# Support

Where people write to the studio about its apps, and get their answer.

**Address:** <https://support.shikanime.studio>

- What someone writes, here or in any other app, is a ticket: a conversation with
  a state and someone who looks after it.
- No account needed. Who has none leaves an email address for an answer.
- An inbox for who has the role for it in Accounts. The bell tells both sides.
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
- [Architecture](../docs/docs/products/support/architecture.md): the way of a
  ticket, the data, who may read it
