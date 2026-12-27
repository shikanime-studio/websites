# Hikari

Hikari is now part of [Sorties](../sorties/README.md). What is left here is a
Worker that sends <https://hikari.shikanime.studio> to the same page on
<https://sorties.shikanime.studio>, so that links people shared keep working.

It also removes the offline copy that Hikari left in browsers.

```sh
pnpm check && pnpm lint && pnpm test
pnpm dev   # http://localhost:3102
```

The database and the bucket named `hikari` belong to Sorties, and stay.

## Go back

Revert the commit that made this change, or choose the version before it of the
Worker `hikari` at Cloudflare. Browsers don't remember the redirect.
