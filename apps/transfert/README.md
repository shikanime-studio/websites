# Transfert

Sends files with a link that stops working after seven days. Who gets the link
can look at the files and download them, without an account.

**Live:** <https://transfert.shikanime.studio>

- Up to 50 files and 100 MiB in a transfer.
- Files chosen without a connection wait on the device, and are sent later.
- Previews of images, RAW photos, video, sound, PDF and text.
- Other apps of the studio can send with it, for who allows them.
- A drive that keeps files, for the people it is turned on for.
- A folder for each project, open to its people only.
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
secrets in `.dev.vars`: `BETTER_AUTH_SECRET` and `ACCOUNTS_CLIENT_SECRET`. A
third, `DRIVE_OWNERS`, lists the addresses of who has a drive.

Merging to `main` does not deploy it: see the technical page.

## Documentation

- [Using Transfert](../docs/docs/products/transfert/index.md)
- [Developing it](../docs/docs/products/transfert/develop.md): settings,
  where things are, deploying
- [API](../docs/docs/products/transfert/api.md)
- [Architecture](../docs/docs/products/transfert/architecture.md): sending,
  the data, links and expiry
