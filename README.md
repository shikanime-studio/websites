# Websites

Shikanime Studio web properties, a pnpm workspace monorepo. Each app
carries its own README, and three pages in the docs: how to use it, how to work
on it, and how it is built. This file is the map.

## Apps

| App                         | What                                                | Address                    | Documentation                                                                                                                                                                     |
| --------------------------- | --------------------------------------------------- | -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [accounts](apps/accounts)   | One sign-in for every studio app                    | accounts.shikanime.studio  | [use](apps/docs/docs/products/accounts/index.md), [technical](apps/docs/docs/products/accounts/technical.md), [architecture](apps/docs/docs/products/accounts/architecture.md)    |
| [docs](apps/docs)           | Documentation: products, infrastructure, services   | docs.shikanime.studio      | [use](apps/docs/docs/products/docs/index.md), [technical](apps/docs/docs/products/docs/technical.md), [architecture](apps/docs/docs/products/docs/architecture.md)                |
| [fade](apps/fade)           | Photo editor for RAW and JPEG, on your own computer | fade.shikanime.studio      | [use](apps/docs/docs/products/fade/index.md), [technical](apps/docs/docs/products/fade/technical.md), [architecture](apps/docs/docs/products/fade/architecture.md)                |
| [hikari](apps/hikari)       | Cosplay photoshoots, being replaced by sorties      | hikari.shikanime.studio    | [use](apps/docs/docs/products/hikari/index.md), [technical](apps/docs/docs/products/hikari/technical.md), [architecture](apps/docs/docs/products/hikari/architecture.md)          |
| [links](apps/links)         | Pages of links                                      | links.shikanime.studio     | [use](apps/docs/docs/products/links/index.md), [technical](apps/docs/docs/products/links/technical.md), [architecture](apps/docs/docs/products/links/architecture.md)             |
| [reiya](apps/reiya)         | Merch, artists and conventions                      | reiya.shikanime.studio     | [use](apps/docs/docs/products/reiya/index.md), [technical](apps/docs/docs/products/reiya/technical.md), [architecture](apps/docs/docs/products/reiya/architecture.md)             |
| [sorties](apps/sorties)     | Going out together, planned on one link             | not live yet               | [use](apps/docs/docs/products/sorties/index.md), [technical](apps/docs/docs/products/sorties/technical.md), [architecture](apps/docs/docs/products/sorties/architecture.md)       |
| [transfert](apps/transfert) | Sends files with a link that expires                | transfert.shikanime.studio | [use](apps/docs/docs/products/transfert/index.md), [technical](apps/docs/docs/products/transfert/technical.md), [architecture](apps/docs/docs/products/transfert/architecture.md) |
| [www](apps/www)             | The studio's site                                   | shikanime.studio           | [use](apps/docs/docs/products/www/index.md), [technical](apps/docs/docs/products/www/technical.md), [architecture](apps/docs/docs/products/www/architecture.md)                   |

## Packages

| Package                                         | What                                                       |
| ----------------------------------------------- | ---------------------------------------------------------- |
| [@shikanime-studio/app](packages/app)           | How an app is wired: sign-in, calls, addresses, page root  |
| [@shikanime-studio/config](packages/config)     | How every workspace is built, checked and tested           |
| [@shikanime-studio/design](packages/design)     | Shared design layer for the product apps                   |
| [@shikanime-studio/fade-mcp](packages/fade-mcp) | Lets an assistant look at the photos open in fade          |
| [@shikanime-studio/flags](packages/flags)       | Shared feature-flag layer                                  |
| [@shikanime-studio/images](packages/images)     | Photo codec, byte-level editing and GPU rendering for fade |
| [@shikanime-studio/plugins](packages/plugins)   | Starts and stops the parts of an app while it runs         |
| [@shikanime-studio/preview](packages/preview)   | Shows files of any kind, for fade and transfert            |
| [@shikanime-studio/vfs](packages/vfs)           | One way to files: folders, browser storage and drives      |

## Develop

```sh
pnpm install
```

direnv users: run `direnv allow` once, the Nix flake dev shell loads on
every directory change. Conventions live in [AGENTS.md](AGENTS.md).
