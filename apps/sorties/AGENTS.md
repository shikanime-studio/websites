# sorties

Photoshoots and days out, planned on one link. Replaces `apps/hikari`; see
[README.md](README.md).

## Commands

- Dev server: `pnpm dev`
- Typecheck: `pnpm check`
- Unit tests: `pnpm test`
- Browser tests: `pnpm test:e2e`

## Deploy

- Cloudflare Workers: `pnpm run deploy` (see [wrangler.jsonc](wrangler.jsonc))
- The database and the bucket are shared with the live Hikari. A migration
  must keep both apps working until Hikari is taken down.
