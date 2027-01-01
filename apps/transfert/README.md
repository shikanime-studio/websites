# Transfert

Sends files with a link that ends on the day the sender chooses. Who gets the
link can look at the files and download them, without an account.

**Live:** <https://transfert.shikanime.studio>

- Up to 50 files in a transfer, and 100 MiB. Larger ones are kept in the sender's
  Boites, for who has room there.
- A name, a message, a password and an end for each link, which can be changed
  after it was sent.
- A link can be sent to email addresses and to handles of the studio, and the
  sender sees how that went for each.
- Files and folders can be dropped on the page, and left out before they go.
- Files chosen without a connection wait on the device, and are sent later.
- Previews of images, RAW photos, video, sound, PDF and text.
- Other apps of the studio can send with it, for who allows them.
- Files that someone keeps in Boites can be sent too.
- Counts downloads and tells the sender of the first.
- Lets the sender revoke a link.
- In English, French and Japanese.

## Run it

```sh
pnpm install             # once, at the root of the repository
pnpm db:migrate:local
pnpm dev                 # http://localhost:5173
pnpm check && pnpm lint
pnpm test                # Vitest
pnpm test:e2e            # Playwright
```

Sending files needs [Accounts](../accounts/README.md) on port 3101, and two
secrets in `.dev.vars`: `BETTER_AUTH_SECRET` and `ACCOUNTS_CLIENT_SECRET`.

Merging to `main` deploys it: see the technical page.

## Documentation

- [Using Transfert](./guide/index.md)
- [Developing it](../docs/docs/products/transfert/develop.md): settings,
  where things are, deploying
- [API](../docs/docs/products/transfert/api.md)
- [Architecture](../docs/docs/products/transfert/architecture.md): sending,
  the data, links and expiry
