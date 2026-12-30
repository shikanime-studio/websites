---
sidebar_position: 2
sidebar_label: Set up your computer
---

# Set up your computer

Each repository brings its own tools, in the right versions, with Nix. You set
up Nix once, and then only clone.

## Before you begin

Install:

- [Git](https://git-scm.com)
- [Nix](https://nixos.org), with flakes enabled
- [direnv](https://direnv.net), which loads the tools when you enter a folder.
  It's optional, and the steps below assume that you have it.

## Get a repository

1. Clone it. This example uses `websites`:

   ```sh
   git clone https://github.com/shikanime-studio/websites
   cd websites
   ```

2. Load its tools:

   ```sh
   direnv allow
   ```

   Without direnv, run `nix develop --no-pure-eval` each time instead.

## Run a web app

1. Install the packages, at the root of `websites`:

   ```sh
   pnpm install
   ```

2. Start an app:

   ```sh
   cd apps/links
   pnpm dev
   ```

3. Open the address that it prints, <http://localhost:3105>.

You see the app, and it changes when you save a file. Every app starts this way.
Some need a database or a secret first, which their **Develop** page says:
[Accounts](../products/accounts/develop.md),
[Docs](../products/docs/develop.md), [Fade](../products/fade/develop.md),
[Links](../products/links/develop.md), [Reiya](../products/reiya/develop.md),
[Sorties](../products/sorties/develop.md), [Studio
site](../products/www/develop.md) and
[Transfert](../products/transfert/develop.md).

## Look inside a running app

Accounts, Fade, Reiya, Sorties and Transfert have a palm tree at the right of
the page in development. It opens the devtools of the libraries: the routes, and
the keyboard shortcuts. The README of
[`packages/devtools`](https://github.com/shikanime-studio/websites/tree/main/packages/devtools)
says how to follow the calls of Effect too.

## What's next

- [Make a change](./index.md)
- [How the apps are built](../products/shared-parts.md)
