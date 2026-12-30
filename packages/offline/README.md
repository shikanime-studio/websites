# @shikanime-studio/offline

Opens an app without a connection. It writes a service worker (`sw.js`) for each
build, and it is what lets a browser install the app.

| Entry        | Gives                                                             |
| ------------ | ----------------------------------------------------------------- |
| `./vite`     | `offline()`, a Vite plugin for an app on TanStack Start           |
| `./astro`    | `offline()`, an Astro integration for a site                     |
| `./register` | `registerWorker`: starts the worker, in a build only              |
| `./shell`    | how the worker asks a server for the page that fits every address |

An app has nothing to do: `studioApp` and `studioSite` of
[`config`](../config) add the plugin, and `StudioRoot` of
[`foundation`](../foundation) starts the worker.

## What the worker does

| Asked for                     | Answer                                                      |
| ----------------------------- | ----------------------------------------------------------- |
| a file of the build           | from the device                                             |
| a page                        | from the network, and from the device after 4 seconds       |
| a picture of the app's own    | from the device once it was seen. The last 200 stay         |
| `/api`, `/rpc`, another origin | from the network only                                       |

What a server answers to `/api` and `/rpc` is a person's own data. The worker
never holds it: [`foundation`](../foundation) keeps it, and erases it when they
sign out.

A site has its pages in the build, and so does an app with
`offline({ prerender: true })`. Any other app makes its pages on the server, so
the worker keeps its **shell**: the page without anything of a person or an
address in it, which the browser then fills from the device.

## Notices

The worker shows what the app's server pushes: `{ title, body, tag, url }` as
JSON, with a `url` of the app itself. It leaves anything else alone. A press
opens the `url`. Only Accounts pushes today, for every app: see [its
architecture](../../apps/docs/docs/products/accounts/architecture.md#on-the-phone-or-computer-itself).

## A new version

The files of a build are kept together under its version, so a page never mixes
two builds. A new worker waits until every tab of the app is closed, then
replaces the old one and removes its files. With a connection people still get
the new version at once, as pages come from the network first.

## Tests

`pnpm test` checks the rules with generated requests and builds. `pnpm
test:offline` in an app tries it in a browser with the connection cut.
