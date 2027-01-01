---
position: 2
label: How apps are built
---

# How the apps are built

The web apps are one workspace, with a folder for each app and shared packages.
They're all put together the same way, with TanStack Start. The studio site
and Docs have their pages written when they're built.

```mermaid
flowchart LR
  subgraph signin["Sign in with Accounts"]
    FADE[Fade]
    TRANSFERT[Transfert]
    SORTIES[Sorties]
    REIYA[Reiya]
    LINKS[Links]
  end
  signin --> ACC[Accounts]
  subgraph open["No sign-in"]
    WWW[Studio site]
    DOCS[Docs]
  end
```

## Shared packages

| Package                  | Gives                                                                                        | Used by                                                           |
| ------------------------ | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `packages/design`        | colors, header, the list of apps, links between pages                                        | every app                                                         |
| `packages/foundation`    | sign-in, the header, settings, the root of the page                                          | Accounts, Fade, Links, Reiya, Sorties, Transfert         |
| `packages/sdk`           | calls between our apps, their addresses and scopes                                           | Accounts, Fade, Links, Reiya, Sorties, Transfert         |
| `packages/accounts-sdk`  | what Accounts answers, and how to ask it                                                     | all apps                                                          |
| `packages/fade-sdk`      | what Fade answers its pages                                                                  | Fade                                                              |
| `packages/transfert-sdk` | what Transfert answers its pages and other apps                                              | Transfert, Fade, Sorties, `packages/foundation`                   |
| `packages/sorties-sdk`   | what Sorties answers its pages, and what its links open                                      | Sorties, Links                                                    |
| `packages/links-sdk`     | what Links answers its pages, and how to bring it something to add                           | Links, Sorties                                                    |
| `packages/boites-sdk`    | what Boites answers its page and other apps                                                  | Boites, Fade                                                      |
| `packages/reiya-sdk`     | what Reiya answers, and how to ask it                                                        | Reiya                                                             |
| `packages/config`        | how a workspace is built, linted and tested                                                  | every app                                                         |
| `packages/devtools`      | the devtools of the libraries, in development only                                           | Accounts, Fade, Links, Reiya, Sorties, Transfert         |
| `packages/offline`       | opens an app without a connection, and lets it be installed                                  | every app                                                         |
| `packages/encoders`      | writes photos as JPEG XL and AVIF                                                            | Fade                                                              |
| `packages/images`        | reads, edits and draws photos                                                                | Fade                                                              |
| `packages/effects`       | turns effects that people write into shaders, sealed off                                     | Fade                                                              |
| `packages/people`        | finds the people in a photo, and what of them is where                                       | Fade                                                              |
| `packages/guide`         | brings the guide of an app into it, from Markdown                                            | Accounts, Fade, Links, Reiya, Sorties, Transfert         |
| `packages/preview`       | shows files of any kind                                                                      | Fade, Transfert                                                   |
| `packages/platform` | what an app needs of where it runs: a database, whoever has it | every app with a database |
| `packages/plugins`       | starts and stops the parts of an app while it runs                                           | Fade, soon                                                        |
| `packages/modules` | runs modules that people write, sealed off, and asks before they get at something | Fade |
| `packages/flags`         | turns a feature on or off without a new deployment, and says what the plan of someone allows | every app with an API                                             |
| `packages/email`         | writes an email and sends it once                                                            | Accounts, Transfert                                               |
| `packages/telemetry`     | logs, failures and traces of a Worker, without private data                                  | Accounts, Boites, Fade, Links, Reiya, Sorties, Transfert |
| `packages/vfs`           | one way to files: folders, browser storage, a drive                                          | Boites, Fade, Transfert                                           |
| `packages/std`           | general helpers that Effect does not have: prints of files, sizes, names in order            | Accounts, Fade, Sorties, Transfert                                |
| `packages/harness`       | lets an AI model use the tools of an app, over ACP                                           | Fade                                                              |
| `packages/mcp`           | lets an assistant use the apps that are open                                                 | Accounts, Boites, Fade, Reiya, Sorties, Transfert                         |
| `packages/companion`     | lets Codex, Claude or a camera on a computer work with an app                                     | Accounts, Boites, Fade, Reiya, Sorties, Transfert                                                              |

Each has a page in [Libraries](./libraries/index.md), and the
[design system](../design/index.md) shows every component.

## Conventions

- **Reading and writing** goes through Effect: a contract with schemas, handlers
  on the server, atoms in the page.
- **The look** comes from `packages/design`, on Astryx components.
- **The header** is `AppHeader` of `packages/foundation` in every app that
  people sign in to: the bell, the settings and the sign-in are in the same
  corner on every page, signed in or not.
- **Assistants** such as Claude reach every app in the same way: at the
  address `/mcp` of the app, or through the companion on the computer of the user.
  Both ask the open tab, and the program does so without a server when that is on
  the same computer. See
  [mcp](../../../../packages/mcp/README.md#add-a-tool).
- **Sending files to anyone** is done by Transfert, from a window of the app that
  has the files. Its parts are in `packages/foundation/src/sending`.
- **The list of apps** in the header is `packages/design/src/apps.ts`. An app
  joins it when it's online.
- **Without a connection**, every app still opens, with `packages/offline`.
- **Nobody asks too often**: Better Auth limits signing in, and `limitApi` of
  `packages/foundation` all other APIs of every app, by person, app or address.
  Who is held up gets a 429 that says when to try again.
- **Moving between pages** never loads the app again: links go through the
  `RouterLink` of `packages/design/router`. An open item or tab is in the
  address, so it survives a refresh, and going back closes an open item.
- **Versions** of dependencies are in the catalogs of `pnpm-workspace.yaml`, by
  what they are for: `catalog:runtime` or `catalog:test`, never a bare
  `catalog:`. An app never names a version itself. A test refuses both.

The rules for folders and files are in
[apps/AGENTS.md](https://github.com/shikanime-studio/websites/blob/main/apps/AGENTS.md),
and those for each kind of change in the [skills](../contributing/skills.md).

## What's next

- [Hosting on Cloudflare](./cloudflare.md)
- [Make a change](../contributing/index.md)
