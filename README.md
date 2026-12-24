# Websites

Shikanime Studio web properties, a pnpm workspace monorepo. Each app and
package carries its own README; this file is the map.

## Apps

| App | What | URL |
| --- | --- | --- |
| [accounts](apps/accounts) | Studio identity provider: one sign-in for every studio app | accounts.shikanime.studio |
| [docs](apps/docs) | Internal platform documentation for Shikanime Studio and Shikanime Labs | docs.shikanime.studio |
| [fade](apps/fade) | Local-first image viewer for RAW and JPEG workflows, rendered on WebGPU | fade.shikanime.studio |
| [hikari](apps/hikari) | Cosplay photoshoot commission planner | hikari.shikanime.studio |
| [links](apps/links) | Links landing page | links.shikanime.studio |
| [reiya](apps/reiya) | Merch and community site: makers, events, shop | reiya.shikanime.studio |
| [www](apps/www) | Public-facing studio site | shikanime.studio |

## Packages

| Package | What |
| --- | --- |
| [@shikanime-studio/design](packages/design) | Shared design layer for the product apps |
| [@shikanime-studio/flags](packages/flags) | Shared feature-flag layer |
| [@shikanime-studio/images](packages/images) | Photo codec, byte-level editing and GPU rendering for fade |

## Develop

```sh
pnpm install
```

direnv users: run `direnv allow` once, the Nix flake dev shell loads on
every directory change. Conventions live in [AGENTS.md](AGENTS.md).
