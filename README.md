# Websites

Shikanime Studio web properties, a pnpm workspace monorepo. Each app
carries its own README, and its pages in the docs: how to use it, how to work on
it, and how it is built. This file is the map.

## Apps

| App                         | What                                                | Address                    | Documentation                                                                                                                                                           |
| --------------------------- | --------------------------------------------------- | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [accounts](apps/accounts)   | One sign-in for every studio app                    | accounts.shikanime.studio  | [use](apps/accounts/guide/index.md), [develop](apps/docs/docs/products/accounts/develop.md), [architecture](apps/docs/docs/products/accounts/architecture.md)           |
| [boites](apps/boites)       | Keeps your folders and files, on every device       | boites.shikanime.studio    | [use](apps/boites/guide/index.md), [develop](apps/docs/docs/products/boites/develop.md), [architecture](apps/docs/docs/products/boites/architecture.md)                 |
| [docs](apps/docs)           | Documentation: products, infrastructure, services   | docs.shikanime.studio      | [use](apps/docs/docs/products/docs/index.md), [develop](apps/docs/docs/products/docs/develop.md), [architecture](apps/docs/docs/products/docs/architecture.md)          |
| [fade](apps/fade)           | Photo editor for RAW and JPEG, on your own computer | fade.shikanime.studio      | [use](apps/fade/guide/index.md), [develop](apps/docs/docs/products/fade/develop.md), [architecture](apps/docs/docs/products/fade/architecture.md)                       |
| [hakurei](apps/hakurei)     | The site of the game                                | hakurei.shikanime.studio   | [use](apps/docs/docs/products/hakurei/index.md), [develop](apps/docs/docs/products/hakurei/develop.md), [architecture](apps/docs/docs/products/hakurei/architecture.md) |
| [links](apps/links)         | Pages of links                                      | links.shikanime.studio     | [use](apps/docs/docs/products/links/index.md), [develop](apps/docs/docs/products/links/develop.md), [architecture](apps/docs/docs/products/links/architecture.md)       |
| [reiya](apps/reiya)         | Merch, artists and conventions                      | reiya.shikanime.studio     | [use](apps/reiya/guide/index.md), [develop](apps/docs/docs/products/reiya/develop.md), [architecture](apps/docs/docs/products/reiya/architecture.md)                    |
| [sorties](apps/sorties)     | Going out together, planned on one link             | sorties.shikanime.studio   | [use](apps/sorties/guide/index.md), [develop](apps/docs/docs/products/sorties/develop.md), [architecture](apps/docs/docs/products/sorties/architecture.md)              |
| [support](apps/support)     | Where people say what they think of the apps        | support.shikanime.studio   | [use](apps/support/guide/index.md), [develop](apps/docs/docs/products/support/develop.md), [architecture](apps/docs/docs/products/support/architecture.md)              |
| [transfert](apps/transfert) | Sends files with a link that expires                | transfert.shikanime.studio | [use](apps/transfert/guide/index.md), [develop](apps/docs/docs/products/transfert/develop.md), [architecture](apps/docs/docs/products/transfert/architecture.md)        |
| [www](apps/www)             | The studio's site                                   | shikanime.studio           | [use](apps/docs/docs/products/www/index.md), [develop](apps/docs/docs/products/www/develop.md), [architecture](apps/docs/docs/products/www/architecture.md)             |

## Packages

| Package                                                   | What                                                               |
| --------------------------------------------------------- | ------------------------------------------------------------------ |
| [@shikanime-studio/foundation](packages/foundation)       | What every app starts from: sign-in, header, settings, page root   |
| [@shikanime-studio/sdk](packages/sdk)                     | How to call our own services: contracts, tokens, addresses         |
| [@shikanime-studio/config](packages/config)               | How every workspace is built, checked and tested                   |
| [@shikanime-studio/design](packages/design)               | Shared design layer for the product apps                           |
| [@shikanime-studio/devtools](packages/devtools)           | The devtools of the libraries, in development only                 |
| [@shikanime-studio/effects](packages/effects)             | Turns effects that people write into shaders, sealed off           |
| [@shikanime-studio/email](packages/email)                 | Writes an email of the studio and sends it once                    |
| [@shikanime-studio/harness](packages/harness)             | Lets an AI model use the tools of an app                           |
| [@shikanime-studio/flags](packages/flags)                 | Feature flags, usage plans and limits                              |
| [@shikanime-studio/guide](packages/guide)                 | Brings the guide of an app into it, from Markdown                  |
| [@shikanime-studio/icons](packages/icons)                 | Draws the icons of every app from its mark                         |
| [@shikanime-studio/encoders](packages/encoders)           | JPEG XL and AVIF encoders for exports                              |
| [@shikanime-studio/images](packages/images)               | Photo codec, byte-level editing and GPU rendering for fade         |
| [@shikanime-studio/mcp](packages/mcp)                     | Lets an assistant use the apps that are open, on one computer      |
| [@shikanime-studio/people](packages/people)               | Finds the people in a photo, and their parts, for fade             |
| [@shikanime-studio/platform](packages/platform) | What apps need of where they run, whoever that is |
| [@shikanime-studio/plugins](packages/plugins)             | Starts and stops the parts of an app while it runs                 |
| [@shikanime-studio/preview](packages/preview)             | Shows files of any kind, for fade and transfert                    |
| [@shikanime-studio/accounts-sdk](packages/accounts-sdk)   | What Accounts answers, for its pages and our other apps            |
| [@shikanime-studio/reiya-sdk](packages/reiya-sdk)         | What Reiya answers, for its pages and our other apps               |
| [@shikanime-studio/fade-sdk](packages/fade-sdk)           | What Fade answers its pages                                        |
| [@shikanime-studio/transfert-sdk](packages/transfert-sdk) | What Transfert answers its pages and other apps                    |
| [@shikanime-studio/links-sdk](packages/links-sdk)         | What Links answers its pages, and how to bring it something to add |
| [@shikanime-studio/sorties-sdk](packages/sorties-sdk)     | What Sorties answers its pages                                     |
| [@shikanime-studio/boites-sdk](packages/boites-sdk)       | What Boites answers its page and other apps                        |
| [@shikanime-studio/support-sdk](packages/support-sdk)     | How to send feedback, and what Support answers                     |
| [@shikanime-studio/std](packages/std)                     | General helpers that Effect does not have                          |
| [@shikanime-studio/telemetry](packages/telemetry)         | Logs, failures and traces of every Worker                          |
| [@shikanime-studio/vfs](packages/vfs)                     | One way to files: folders, browser storage and drives              |

## Develop

```sh
pnpm install
```

direnv users: run `direnv allow` once, the Nix flake dev shell loads on
every directory change. Conventions live in [AGENTS.md](AGENTS.md),
and the steps for each kind of change in [`.claude/skills`](.claude/skills).
