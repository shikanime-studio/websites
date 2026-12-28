---
sidebar_position: 2
sidebar_label: Technical
---

# Fade: technical

The code is in
[`apps/fade`](https://github.com/shikanime-studio/websites/tree/main/apps/fade).
Reading and drawing photos is in
[`packages/images`](https://github.com/shikanime-studio/websites/tree/main/packages/images),
whose README explains plugins, masks, formats and working copies. Finding people
is in
[`packages/people`](https://github.com/shikanime-studio/websites/tree/main/packages/people).

## Stack

| Layer     | Choice                                                    |
| --------- | --------------------------------------------------------- |
| Interface | React 19, TanStack Router and Start, Astryx, StyleX, Tailwind |
| State     | Effect atoms (`@effect/atom-react`)                       |
| Drawing   | WebGPU through TypeGPU, in a web worker                   |
| Storage   | IndexedDB for projects and edits, `localStorage` for settings          |
| Server    | Cloudflare Workers, for the page and the optional sign-in |

## Commands

```sh
pnpm dev        # http://localhost:3000
pnpm lint
pnpm test       # unit and property tests, Vitest
pnpm test:e2e   # Playwright, drawing with WebGPU in software
pnpm build
```

The Playwright tests run in Chromium. What Fade does without WebGPU and without
folders, `tests/e2e/any-browser.spec.ts`, also runs in Firefox and WebKit, the
engine of Safari. Playwright's builds of those have no WebGPU on Linux. Install
all three once with `pnpm exec playwright install`, or run
`pnpm test:e2e --project=chromium`.

GitHub runs all of them on every pull request, two at a time in six parts. They
start with `tests/e2e/warm-up.setup.ts`, since a new dev server is slow and reloads
pages while it compiles.

`tests/e2e/sliders.spec.ts` moves every slider of every plugin, by the list that
Fade draws with, so a new plugin is tested without a change there. A slider that
does nothing until another is moved has to be named in `Needs`.

## Settings

| Name                     | Where                | Purpose                                  |
| ------------------------ | -------------------- | ---------------------------------------- |
| `ACCOUNTS_CLIENT_SECRET` | secret / `.dev.vars` | the `fade` client of the Accounts Center |
| `STUDIO_SESSION_SECRET`  | secret / `.dev.vars` | signs the cookie of who is signed in     |
| `VITE_MIXPANEL_TOKEN`    | build                | Mixpanel project                         |
| `VITE_MIXPANEL_API_HOST` | build                | Mixpanel address                         |
| `VITE_SITE`              | build, optional      | the address of the site                  |
| `VITE_ACCOUNTS_SITE`     | build, optional      | the address of the Accounts Center       |
| `VITE_TRANSFERT_SITE`    | build, optional      | the address of Transfert and its drive   |
| `VITE_GOOGLE_DRIVE`      | build, optional      | `true` offers Google Drive. Off for now  |
| `VITE_PUBLIC_GOOGLE_CLIENT_ID` | build, optional | the client of Google, as in Accounts    |

The editor works without the two secrets. Only signing in needs them.

Google Drive is in the code and switched off: nobody sees it, and nothing is
loaded from Google. `pnpm test:e2e:google` tests it switched on, against a
stand-in. Before it is offered, it needs three things in the studio's Google
project: the Google Drive
API turned on, the scope `drive.file` on the consent screen, and the address of
Fade among the JavaScript origins of the client.

## Where things are

| Path                       | What it holds                                       |
| -------------------------- | --------------------------------------------------- |
| `src/lib/edits/edits.ts`         | the edit model: overlays, versions, forks. Pure     |
| `src/lib/edits/edit-graph.ts`    | overlays, splits and branches, and moving them      |
| `src/lib/edits/edit-commands.ts` | everything that can be done to edits, as data       |
| `src/lib/edits/edits-atoms.ts`   | the edits on screen, changed by `editActionAtom`    |
| `src/lib/edits/edits-store.ts`   | saving and loading edits                            |
| `src/lib/edits/edit-session.ts`  | recording a version, and saving it on the way out   |
| `src/lib/edits/together.ts`      | which commands suit other photos, and running them there. Pure |
| `src/lib/edits/together-atoms.ts` | changing the chosen photos, and undoing that as one |
| `src/lib/photos/chosen-atoms.ts`  | choosing several photos                             |
| `src/lib/photos/photo-atoms.ts`   | file, EXIF, thumbnail and drawing of a photo        |
| `src/lib/photos/nearby-atoms.ts`  | which photos are near the screen, and load first    |
| `src/lib/photos/turns.ts`         | a few pieces of work at once, the nearest first     |
| `src/lib/edits/step-atoms.ts`    | splitting, moving and removing the chosen step      |
| `src/lib/edits/graph-layout.ts`  | where the steps and wires of the graph are drawn    |
| `src/lib/workspace/workspaces.ts`    | the workspaces, the two places of a wide window, and which modules are where |
| `src/lib/plugins/plugins.ts`       | the rendering modules there are, in the order they run |
| `src/lib/plugins/plugin-atoms.ts`  | what plugins add: the modules, panels, viewers and drives there are |
| `src/lib/plugins/switch-atoms.ts`  | switching plugins, and what a photo is shown without |
| `src/lib/projects/projects.ts`      | what a project is: photos, sources, names. Pure     |
| `src/lib/projects/project-place.ts` | the photos of a project as one `Place`              |
| `src/lib/projects/projects-store.ts` | saving projects, and the pictures on their cards   |
| `src/lib/projects/project-atoms.ts` | making, opening, changing and deleting projects     |
| `src/lib/database.ts`      | IndexedDB, for what is not text                     |
| `src/lib/projects/place.ts`         | where the open photos are, and adding copies        |
| `src/lib/photos/fs.ts`            | the pickers, and listing and grouping the files     |
| `src/lib/projects/folder-store.ts`  | what was open last, asking to read it again, and what is synced |
| `src/lib/export/export-atoms.ts` | which photos are exported, and how far that is      |
| `src/lib/export/export-each.ts`  | one photo after the other, and which failed. Pure   |
| `src/lib/export/draw-photo.ts`   | a photo with its edits as a file, on screen or not  |
| `src/lib/drive/drive-sync.ts`    | keeping a folder of the drive like the open one     |
| `src/lib/drive/drive-export.ts`  | saving an export in the drive                       |
| `src/lib/drive/drive-atoms.ts`   | when to sync, and what came of it                   |
| `src/lib/masks/color-picks.ts`   | the colors under the pointer, for a color range     |
| `src/lib/people/people-atoms.ts` | who is in a photo, and telling the engine           |
| `src/lib/retouch/blemish-atoms.ts` | finding blemishes, and covering them as spots     |
| `src/routes/api/models/$id.ts`   | hands on the models that finding people needs       |
| `src/lib/drive/drives.ts`        | what a drive is, and those that Fade comes with     |
| `src/lib/drive/google-access.ts` | asking for access to Google Drive, and keeping it   |
| `src/lib/edits/edits-merge.ts`   | putting together the edits of two devices. Pure     |
| `src/lib/assistant/assistant.ts`     | what an assistant is answered                       |
| `src/lib/assistant/assistant-edits.ts` | how an assistant's edits are made and refused     |
| `src/lib/assistant/assistant-export-atoms.ts` | asking the user before it saves files     |
| `src/lib/assistant/assistant-runs.ts` | which versions "Undo Claude's edits" takes back    |
| `src/lib/edits/change-edits.ts`  | changing a photo that may not be on screen          |
| `src/lib/assistant/assistant-atoms.ts` | connecting to the assistant's program             |
| `src/lib/compatibility/checks.ts` | tries each feature in this browser, as Fade uses it |
| `src/lib/compatibility/browsers.ts` | what other browsers can do, compared with MDN's data by a test |
| `src/lib/studio-session.ts` | the signed cookie                                  |
| `src/workers/images.worker.ts` | the worker, which serves `packages/images`      |
| `src/workers/people.worker.ts` | another, which serves `packages/people`         |
| `src/lib/workspace/workspace-tools.tsx` | the tools of each workspace               |
| `src/lib/workspace/grid.ts`          | the grid that the panels are in, and all that is done to it. Pure |
| `src/lib/workspace/grid-boxes.ts`    | where a grid is on screen, and where a dragged panel goes. Pure |
| `src/lib/workspace/panel-atoms.ts`   | what a panel is, and the list that plugins add them to |
| `src/lib/workspace/layout-atoms.ts`  | the grid of each place, and every way to change it |
| `src/lib/workspace/own-panels.tsx`        | the panels that Fade comes with                |
| `src/lib/photos/viewer-atoms.ts`     | what a viewer is, and the list that plugins add them to |
| `src/lib/photos/own-viewers.tsx` | what Fade shows each kind of file with          |
| `src/lib/scopes/scopes.ts`        | the pictures of the scopes, and where a color is on them. Pure |
| `src/lib/workspace/search.ts`        | finding entries by name, and amounts. Pure          |
| `src/hooks/workspace/useSearchEntries.ts` | everything the search can find and do          |
| `src/i18n/messages.ts`     | every word of Fade, in each language                |
| `src/i18n/module-messages.ts` | the names of the rendering modules and sliders   |
| `src/i18n/edit-words.ts`   | saved steps and versions, in the reader's language  |
| `src/components/`          | a folder per subject, as in `lib` and `hooks`                          |
| `tests/e2e/`                     | Playwright tests and their photos                   |

## What is kept in the browser

| Key                      | Where          | Holds                              |
| ------------------------ | -------------- | ---------------------------------- |
| `fade-projects`          | IndexedDB      | projects, and the pictures on their cards |
| `fade-edits`             | IndexedDB      | versions and forks of each photo, for each project |
| `fade-edits:<photo>`     | `localStorage` | an edit on its way to IndexedDB    |
| `fade-folder`            | IndexedDB      | what was open last, and what is synced with the drive |
| `photos`                 | private file storage | copies of photos that were chosen one by one |
| `drive`                  | private file storage | downloaded photos of the drive |
| `models`                 | Cache storage  | the models that find people        |
| `fade-drive-kind`        | `localStorage` | which drive is connected           |
| `fade-google`            | `sessionStorage` | access to Google Drive, for an hour |
| `fade-photo`             | `localStorage` | the name of the selected photo     |
| `fade-visit`             | `sessionStorage` | that this tab has been here, so a refresh does not go to the projects |
| `fade-settings`          | `localStorage` | which panels and sections are open, which plugins are off, and which warnings were closed |
| `fade-keymaps`           | `localStorage` | keys that differ from the defaults |
| `fade-presets`           | `localStorage` | your presets                       |
| `fade-export`            | `localStorage` | the last export options            |
| `fade-assistant-code`    | `localStorage` | the code of the assistant's program |
| `fade-assistant`         | `sessionStorage` | whether it may connect, in this tab |
| `fade-assistant-edits`   | `sessionStorage` | whether it may edit, in this tab |

There is no screen to change keys yet: `fade-keymaps` is only read.

## Common changes

- **A new effect:** write a plugin in `packages/images/src/engine/plugins`, and
  add it to `builtinPlugins`. The worker draws it, the Effects group shows its
  sliders, and Settings can switch it off. Its `stage` says when it runs. With
  `workspace: "color"` it is in Color, and with `controls` it has wheels or
  curves to drag. Its `icon` is the name of a Lucide icon, which
  `icons.ts` has to know. Its names in each language go in
  `src/i18n/module-messages.ts`; without them it shows its own, and a test fails.
- **Something that draws or measures a photo:** take the modules from
  `pluginsAtom`, which has those that are on. Code that reads or changes edits
  takes them from `plugins.ts`, since edits keep the settings of what is off.
- **A new kind of file to show:** add a viewer to `own-viewers.tsx`, with the
  files it takes. If Transfert should show it too, write it in
  `packages/preview`, in `viewers.ts`. A type that is told by the name of the file
  goes in `media-type.ts` there.
- **A new drive:** write a `Vfs` for it in `packages/vfs`, held to the same laws
  as the others by `laws-fixture.ts`. Then add it to `ownDrives` in `drives.ts`,
  with how it is connected. Its `id` is kept in projects, so never change it.
- **A new text:** add it to `src/i18n/messages.ts` in each language. See the
  README of `packages/design`.
- **A new tool:** write a component, and add it to a list in
  `workspace-tools.tsx`. It then shows on phones and in wide windows. Its icon
  goes in `icons.ts`, under its id.
- **A new edit:** add a pure function to `edits.ts` and a command to
  `edit-commands.ts`, with what it is refused for. Dispatch it from a component.
- **Something new that Fade needs of a browser:** add it to `features.ts` in
  `src/lib/compatibility`, with a check that really tries it, and say in
  `browsers.spec.ts` which calls it needs. Without another way to do it, it also
  goes in `VitalFeatures`, so that people are warned.
- **`browsers.spec.ts` fails after an update:** a browser has learned something.
  Copy what the test expected to `browsers.ts`.
- **A new camera:** add its color matrix to `camera-color.ts` in
  `packages/images`.
- **A new tool for assistants:** describe it in `packages/fade-mcp`, in
  `src/tools.ts`, and answer it in `assistant.ts`, or in `assistant-edits.ts` when
  it edits.
- **After changing an edit command:** run `pnpm vitest run assistant-edits -u`,
  which updates what assistants are told about it.
- **Another model:** add it to `models.ts` in `packages/people`, with an address
  that never changes and its hash. Check that its license allows commercial use.

## Traps

- Behind a proxy, `pnpm dev` needs `NODE_USE_ENV_PROXY=1` to fetch the models that
  find people.
- Steps, forks and versions are saved with English names, and `edit-words.ts`
  translates them when they are shown. Never save a translated one: another
  device may be in another language, and assistants read them too.
- Wrap Effect's `kvs` atoms in `keepAlive`. One that is let go and read again at
  once can write its default over what was stored.
- A field of a TypeGPU struct can't have a name that WGSL reserves, such as
  `from`.
- Headless Chromium needs the flags in `playwright.config.ts`, or its graphics
  process ends on the first WebGPU canvas.

## Deploy

Merging to `main` deploys it. By hand: `pnpm build && pnpm run deploy`.
