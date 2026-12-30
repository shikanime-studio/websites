---
sidebar_position: 5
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

   In `websites`, this also builds and deploys the site of Hakurei. To deploy
   [only the site](../../products/hakurei/develop.md#deploy), name it.

> **Caution:** Read the plan before you apply it. A resource that's replaced or
> deleted takes its data with it.
