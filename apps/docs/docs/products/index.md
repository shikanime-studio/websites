---
sidebar_position: 1
sidebar_label: Overview
---

# Products

Eight web apps and a game. The apps are in one repository,
[`websites`](https://github.com/shikanime-studio/websites), and each has three
pages here: how to use it, how to work on it, and how it is built.

| Product                    | Address                    | What it is                                     |
| -------------------------- | -------------------------- | ---------------------------------------------- |
| [Fade](./fade/)            | fade.shikanime.studio      | edits photos, RAW and JPEG, on your own computer |
| [Transfert](./transfert/)  | transfert.shikanime.studio | sends files with a link that expires           |
| [Sorties](./sorties/)      | sorties.shikanime.studio   | going out together, planned on one link        |
| [Reiya](./reiya/)          | reiya.shikanime.studio     | merch, artists and conventions                 |
| [Accounts](./accounts/)    | accounts.shikanime.studio  | one sign-in for every app                      |
| [Studio site](./www/)      | shikanime.studio           | the studio's site                              |
| [Links](./links/)          | links.shikanime.studio     | pages of links                                 |
| [Docs](./docs/)            | docs.shikanime.studio      | this site                                      |
| [Hakurei](./hakurei)       | played from the code       | a tactical online game                         |

## How the apps fit together

```mermaid
flowchart LR
  subgraph signin["Sign in with Accounts"]
    FADE[Fade]
    TRANSFERT[Transfert]
    SORTIES[Sorties]
    REIYA[Reiya]
  end
  signin --> ACC[Accounts]
  subgraph open["No sign-in"]
    WWW[Studio site]
    LINKS[Links]
    DOCS[Docs]
  end
```

- **[Sign-in](./identity-mesh)** is the same account everywhere, but each app
  has its own session.
- **Each app has its own data.**
- **They look and behave alike**: see below.
- **Where they run**, and how a change gets there, is in
  [Where the apps run](./cloudflare).

## What the apps share

| Package             | Gives                                                         | Used by                           |
| ------------------- | ------------------------------------------------------------- | --------------------------------- |
| `packages/design`   | colors, header, the list of apps,         links between pages | every app; Links and Docs in part |
| `packages/app`      | sign-in, calls to the server, addresses, the root of the page | Accounts, Fade, Reiya, Sorties, Transfert |
| `packages/config`   | how a workspace is built, linted and tested                   | every app                         |
| `packages/offline`  | opens an app without a connection, and lets it be installed   | every app but Docs                |
| `packages/images`   | reads, edits and draws photos                                 | Fade                              |
| `packages/people`   | finds the people in a photo, and what of them is where        | Fade                              |
| `packages/preview`  | shows files of any kind                                       | Fade, Transfert                   |
| `packages/plugins`  | starts and stops the parts of an app while it runs            | Fade, soon                        |
| `packages/flags`    | turns a feature on or off without a new deployment            | Sorties                           |
| `packages/vfs`      | one way to files: folders, browser storage, the drive         | Transfert                         |
| `packages/fade-mcp` | lets an assistant look at the photos open in Fade             | Fade                              |

The apps with a server are put together the same way, with TanStack Start:

- **Reading and writing** goes through Effect: a contract with schemas, handlers
  on the server, atoms in the page.
- **The look** comes from `packages/design`, on Astryx components.
- **The list of apps** in the header is `packages/design/src/apps.ts`.
  An app joins it when it is online.
- **Without a connection** every app still opens, and shows what it last read.
  It can be installed: from the menu of the browser, "Install" or "Add to Home
  screen". Signing out erases what was kept on the device. In Sorties you
  can also make changes, which are sent later. Fade works on the photos on your
  device. Elsewhere a change still needs a connection.
- **Moving between pages** never loads the app again: links go through the
  `RouterLink` of `packages/design/router`. An open item or tab is in the
  address, so it survives a refresh, and going back closes an open item.
- **Versions** of dependencies are in the catalogs of `pnpm-workspace.yaml`. An
  app never names a version itself, and the lint refuses it.
