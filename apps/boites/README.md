# Boites

Keeps people's folders and files. It has a page for them, and the studio's other
apps ask it for the people who allowed them.

**Live:** <https://boites.shikanime.studio>, but not yet in the menu of the apps.

- A page with folders, a search, previews and a bin, which also works without a
  connection.
- Files in the storage of the studio, or in each person's own Google Drive.
- A box for the drive of each person, and boxes that an app makes for itself.
- Boxes for the people of a project, who may look, add or change.
- Files as large as the room that is left, sent in parts that can be sent again.
- What changed since a device last asked.
- Versions that an app keeps, whatever happens to the files.
- Folders, names that can be changed, and a bin that keeps things for 30 days.
- Typed calls, with Effect RPC.

## Run it

```sh
pnpm install             # once, at the root of the repository
pnpm db:migrate:local
pnpm dev                 # http://localhost:3108
pnpm check && pnpm lint
pnpm test                # Vitest, on a local D1 and R2
pnpm test:e2e            # the page, in a browser
pnpm test:offline        # a build of it, without a connection
```

Merging to `main` does not deploy it: see the technical page.

## Documentation

- [Guide](./guide/index.md)
- [What Boites is for](../docs/docs/products/boites/index.md)
- [Developing it](../docs/docs/products/boites/develop.md): settings, structure,
  pitfalls, deployment
- [How it is built](../docs/docs/products/boites/architecture.md)
- [API](../docs/docs/products/boites/api.md)
