---
sidebar_position: 2
sidebar_label: How apps are built
---

# How the apps are built

The web apps are one workspace, with a folder for each app and shared packages.
The apps with a server are put together the same way, with TanStack Start. The
studio site, Links and Docs are static Astro sites.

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

## Shared packages

| Package             | Gives                                                                                        | Used by                                         |
| ------------------- | -------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| `packages/design`   | colors, header, the list of apps, links between pages                                        | every app; Links and Docs in part               |
| `packages/app`      | sign-in, calls to the server, addresses, the root of the page                                | Accounts, Fade, Reiya, Sorties, Transfert       |
| `packages/config`   | how a workspace is built, linted and tested                                                  | every app                                       |
| `packages/offline`  | opens an app without a connection, and lets it be installed                                  | every app                                       |
| `packages/images`   | reads, edits and draws photos                                                                | Fade                                            |
| `packages/effects`  | turns effects that people write into shaders, sealed off                                     | Fade                                            |
| `packages/people`   | finds the people in a photo, and what of them is where                                       | Fade                                            |
| `packages/preview`  | shows files of any kind                                                                      | Fade, Transfert                                 |
| `packages/plugins`  | starts and stops the parts of an app while it runs                                           | Fade, soon                                      |
| `packages/flags`    | turns a feature on or off without a new deployment, and says what the plan of someone allows | Sorties, Transfert                              |
| `packages/email`    | writes an email and sends it once                                                            | Accounts and Transfert, once there is a service |
| `packages/vfs`      | one way to files: folders, browser storage, the drive                                        | Transfert                                       |
| `packages/fade-mcp` | lets an assistant look at the photos open in Fade                                            | Fade                                            |

Each package has a README in
[`packages`](https://github.com/shikanime-studio/websites/tree/main/packages).

## Conventions

- **Reading and writing** goes through Effect: a contract with schemas, handlers
  on the server, atoms in the page.
- **The look** comes from `packages/design`, on Astryx components.
- **The list of apps** in the header is `packages/design/src/apps.ts`. An app
  joins it when it's online.
- **Without a connection**, every app still opens, with `packages/offline`.
- **Moving between pages** never loads the app again: links go through the
  `RouterLink` of `packages/design/router`. An open item or tab is in the
  address, so it survives a refresh, and going back closes an open item.
- **Versions** of dependencies are in the catalogs of `pnpm-workspace.yaml`. An
  app never names a version itself, and the lint refuses it.

The rules for folders, files and tests are in the repository's
[AGENTS.md](https://github.com/shikanime-studio/websites/blob/main/AGENTS.md).

## What's next

- [Hosting on Cloudflare](./cloudflare.md)
- [Make a change](../contributing/index.md)
