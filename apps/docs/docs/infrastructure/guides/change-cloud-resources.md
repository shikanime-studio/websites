---
position: 5
---

# Change cloud resources

Cloud resources are described with [Alchemy](https://alchemy.run), and applied
by hand: a merge doesn't change them. Which repository has which is in
[Cloud](../cloud.md#who-creates-what).

## Before you begin

- [Set up your computer](../../contributing/get-started.md), and clone the
  repository.
- Have the keys of the providers in your environment. The state is kept at
  Cloudflare.

## Change them

1. Edit `alchemy.run.ts`, and have the change reviewed in a pull request.

2. See what would change:

   ```sh
   pnpm install
   pnpm alchemy plan --stage prod
   ```

3. When that's what you expect, apply it:

   ```sh
   pnpm alchemy deploy --stage prod
   ```

> **Caution:** Read the plan before you apply it. A resource that's replaced or
> deleted takes its data with it.

## Change the builds of the web apps

This is in `websites`. `--include` leaves the databases and the rules alone:

```sh
pnpm alchemy deploy --stage prod --include 'builds/*' --dry-run
pnpm alchemy deploy --stage prod --include 'builds/*'
```

A new app needs its Worker first, so
[deploy it by hand](../../contributing/deploy-a-web-app.md#deploy-by-hand) once.
When a build needs a value that Cloudflare doesn't have yet, such as
`VITE_PUBLIC_GOOGLE_MAPS_KEY`, the command says so. Have it in your environment
that one time. Fade and Sorties each have their own, so bring them one by one.
That of Fade is in this repository, encrypted:

```sh
sops exec-env secrets/fade.enc.yaml \
  "pnpm alchemy deploy --stage prod --include 'builds/fade' --dry-run"
```

If it lists only that, run it again without `--dry-run`.

## Open credit to someone

The flag `pay-as-you-go` says who can add credit in Accounts. `CREDIT_OPEN_TO`
has their ids in Accounts, with a comma between them. Those are people, so keep
them out of Git:

```sh
export CREDIT_OPEN_TO=<ID_IN_ACCOUNTS>
pnpm alchemy deploy --stage prod --include 'flags/pay-as-you-go' --dry-run
pnpm alchemy deploy --stage prod --include 'flags/pay-as-you-go'
```

> **Caution:** Give everyone it stays open to. Without `CREDIT_OPEN_TO`, a deploy
> that includes the flag closes credit to everyone.
