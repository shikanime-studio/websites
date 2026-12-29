# Accounts

The one sign-in of the studio's apps. It is an OpenID Connect provider, so an
app asks it who someone is and keeps no password of its own.

**Live:** <https://accounts.shikanime.studio>

- Sign-in with Google.
- Sign-in with one tap, on a prompt that every app shows over its own page.
- Settings: name, active sessions, and the apps that use the account.
- Roles: developers register apps, admins look after them all and give roles.
- Projects, which the apps share: a name, its people, and what each may do.
- Keeps the notifications of every app, which the bell in each of them shows.
- Asks before an app may use an account for the first time.
- In English, French and Japanese.

## Run it

```sh
pnpm install             # once, at the root of the repository
pnpm db:migrate:local
pnpm dev                 # http://localhost:3101
pnpm check && pnpm lint
pnpm test                # Vitest
pnpm test:e2e            # Playwright
pnpm test:studio         # Playwright, with every app running
```

It needs `BETTER_AUTH_SECRET` in `.dev.vars`, and `GOOGLE_CLIENT_SECRET` to sign
in with Google. `scripts/register-client.mjs` adds an app, and
`scripts/give-role.mjs` makes the first admin.

## Documentation

- [Using Accounts](../docs/docs/products/accounts/index.md)
- [Developing it](../docs/docs/products/accounts/develop.md): settings,
  where things are, deploying
- [Registering an app](../docs/docs/products/accounts/guides/register-an-app.md)
- [Architecture](../docs/docs/products/accounts/architecture.md): how an app
  signs someone in, the data
