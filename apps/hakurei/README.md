# Hakurei

The site of [Hakurei](https://github.com/shikanime-studio/hakurei), an online
tactical game in the world of Touhou. It has a look of its own, not that of the
other apps.

**Address:** <https://hakurei.shikanime.studio>, once it's deployed

## Run it

```sh
pnpm install             # once, at the root of the repository
pnpm dev                 # http://localhost:3108
pnpm check && pnpm lint
pnpm test                # Vitest
pnpm test:e2e            # Playwright
pnpm test:offline        # Playwright, without a connection
```

After a change to the words, run `scripts/cut-fonts.sh`: the fonts only hold the
letters that the site uses.

Hakurei is an unofficial fan work. Touhou Project is by ZUN and Team Shanghai
Alice.

## Documentation

- [The game](../docs/docs/products/hakurei/index.md)
- [Developing the site](../docs/docs/products/hakurei/develop.md)
- [Architecture](../docs/docs/products/hakurei/architecture.md)
