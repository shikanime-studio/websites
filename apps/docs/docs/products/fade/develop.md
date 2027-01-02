---
position: 6
label: Develop
---

# Develop Fade

Run Fade on your computer, change it, and deploy it. The code is in
[`apps/fade`](https://github.com/shikanime-studio/websites/tree/main/apps/fade).
These packages do the heavy work:
[`packages/images`](https://github.com/shikanime-studio/websites/tree/main/packages/images)
reads and draws photos,
[`packages/people`](https://github.com/shikanime-studio/websites/tree/main/packages/people)
finds people, and
[`packages/effects`](https://github.com/shikanime-studio/websites/tree/main/packages/effects)
makes shaders of effects that people write.

## Before you begin

[Set up your computer](../../contributing/get-started.md). Fade needs no
settings except for signing in. That also takes a local database, which
`pnpm db:migrate:local` makes.

## Run it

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
`pnpm test:e2e --project=chromium`. `nix build -L .#tests.browser.fade` brings
them along, and runs the tests as GitHub does.

On a pull request, GitHub runs only the main stories, in Chromium and in Firefox
at the size of a phone. They are listed in `playwright.short.config.ts`. Run the
tests of what you change yourself. All of them run every night on `main`, two at
a time in six parts, and when you start `browser.yaml` by hand on a branch. They
start with `tests/e2e/warm-up.setup.ts`, since a new dev server is slow and
reloads pages while it compiles.

`tests/e2e/sliders.spec.ts` moves every slider of every plugin, by the list that
Fade draws with, so a new plugin is tested without a change there. A slider that
does nothing until another is moved has to be named in `Needs`.

## Settings

| Name                     | Where                | Purpose                                  |
| ------------------------ | -------------------- | ---------------------------------------- |
| `ACCOUNTS_CLIENT_SECRET` | secret / `.dev.vars` | the `fade` client of Accounts            |
| `BETTER_AUTH_SECRET`     | secret / `.dev.vars` | signs the cookie of who is signed in     |
| `VITE_SITE`              | build, optional      | the address of the site                  |
| `VITE_ACCOUNTS_SITE`     | build, optional      | the address of Accounts                  |
| `VITE_TRANSFERT_SITE`    | build, optional      | the address of Transfert                 |
| `VITE_BOITES_SITE`       | build, optional      | the address of Boites, where files go    |
| `VITE_SORTIES_SITE`      | build, optional      | the address of Sorties                   |
| `VITE_PUBLIC_GOOGLE_MAPS_KEY` | build, optional | the map in Info. Without it, a link leads to Google Maps |

The editor works without the two secrets. Only signing in needs them.

The client `fade` in Accounts uses Boites and Sorties. To change it, run this in
`apps/accounts`, which replaces its redirects and permissions. Without `--local`
it changes the live database. Leave out `--out`, so that Fade keeps its secret:

```sh
live=https://fade.shikanime.studio/api/auth/callback
local=http://localhost:3000/api/auth/callback
node scripts/register-client.mjs --id fade --name Fade \
  --redirect $live/accounts \
  --redirect $live/accounts-files \
  --redirect $live/accounts-sorties-files \
  --redirect $live/accounts-sorties-plan \
  --redirect $live/accounts-transfert \
  --redirect $local/accounts \
  --redirect $local/accounts-files \
  --redirect $local/accounts-sorties-files \
  --redirect $local/accounts-sorties-plan \
  --redirect $local/accounts-transfert \
  --uses files --uses sorties-files --uses sorties-plan \
  --uses transfert --own roles
```

## Change a limit

How long a slider rests before its value is kept, how large a thumbnail is, how
many people a project has room for: each has a usual value and the name of a
variable in `src/lib/policy.ts`. Change the usual value there, or set the
variable in `vars` of `wrangler.jsonc`:

```jsonc
"vars": { "PROJECT_PEOPLE_MOST": "200" },
```

What pages follow has a name that begins with `VITE_`, and is set when the app
is built. A value that makes no sense fails what needs it, with the name of the
variable in the log.

What measures a photo, such as when a picture counts as blurry, is no choice of
the app. It stays a named constant beside the code that measures.

## Put it online the first time

A merge deploys Fade, and since signing in went through Better Auth it needs a
database. So this comes before the merge that brings it:

1. Make the database with `alchemy.run.ts`, and add its `database_id` to
   `wrangler.jsonc`.
2. Run `pnpm db:migrate:remote`.
3. Give the Worker its `BETTER_AUTH_SECRET`.
4. [Register](../accounts/guides/register-an-app.md) the client `fade` again
   with `/api/auth/callback/accounts` beside its old callback, which the version
   that is online still uses. Leave out `--out`, so that it keeps its secret.

Everyone has to sign in to Fade once more. Projects and edits stay.

## Stack

| Layer     | Choice                                                    |
| --------- | --------------------------------------------------------- |
| Interface | React 19, TanStack Router and Start, Astryx, StyleX, Tailwind |
| State     | Effect atoms (`@effect/atom-react`)                       |
| Drawing   | WebGPU through TypeGPU, in a web worker                   |
| Storage   | IndexedDB for projects and edits, `localStorage` for settings          |
| Server    | Cloudflare Workers with D1, for the page and the optional sign-in |

## Common changes

- **A new effect:** write it in `packages/effects/own`, as anyone would write
  one, with a test. `pnpm -C packages/effects test -u` makes its shader. Name
  it in `made.ts` in `packages/images/src/engine/plugins`, and add it to
  `builtinPlugins`. One that makes each color from that color alone is a
  `PhotoEffect.makeColor`: Fade draws all of those together, so each costs
  next to nothing. What that format can't do, such as shapes, masks of people
  and curves to drag, is still a plugin in that folder. The worker draws it,
  the Effects group shows its sliders, and Settings can switch it off. Its
  `stage` says when it runs. With `workspace: "color"` it is in Color, and
  with `controls` it has wheels to drag. Its `icon` is the name of a Lucide
  icon, which `icons.ts` has to know. Its names in each language go in
  `src/i18n/module-messages.ts`; without them it shows its own, and a test
  fails. What it is for goes in `src/i18n/explain-messages.ts`, for its page
  under Modules. It also needs a guide beside it, in every language, as
  `<file>.guide.md`, `.guide.fr.md` and `.guide.ja.md`, with the name of each
  slider in bold. That is on the same page, and the **?** beside it leads
  there. Its tags, and the sliders that show what it does there, go in
  `src/lib/plugins/tool-looks.ts`; a test fails without them.
- **A new preset or effect in the marketplace:** a folder in
  `packages/effects/listed`, as the README there says. Its folder is its id for
  good. Its `guide` is what people read behind its **?**, in every language.
- **More for effects that people write:** add it to `Tools` in
  `packages/effects/src/photo-effect.ts` and to `sealed/shader.ts`. What is
  there stays, since effects that others wrote use it. A change of what their
  shaders are given needs another `EffectFormat`, and then all have to be made
  again. More at the end of `DrawingSchema` does not: older shaders don't read
  it.
- **Something that draws or measures a photo:** take the modules from
  `pluginsAtom`, which has those that are on. Code that reads or changes edits
  takes them from `plugins.ts`, since edits keep the settings of what is off.
- **The keys of another app:** add a file to `src/lib/shortcuts/keymaps`, with
  the name of the app, where its keys are written, and only those that differ
  from Fade's. It is then a module, and a choice in the settings. The name of
  the file is kept in people's settings, so never change it. A test fails for
  keys that do two things.
- **A new kind of file to show:** add a viewer to `own-viewers.tsx`, with the
  files it takes. If Transfert should show it too, write it in
  `packages/preview`, in `viewers.ts`. A type that is told by the name of the
  file goes in `media-type.ts` there.
- **A new export format:** add it to `ExportFormatSchema` in `packages/images`,
  and what it can hold to `formats` beside it. `encode.ts` writes the file. The
  types then ask for its line in `exporters.ts` and for what the panel says of
  it. The export, the settings and the assistant go by those.
- **A new drive:** write a `Vfs` for it in `packages/vfs`, held to the same laws
  as the others by `testings/laws.ts`. Then add it to `ownDrives` in `drives.ts`,
  with how it is connected. Its `id` is kept in projects, so never change it.
- **Something new that answers in Ask:** add it to `own-answering.ts`, with how
  it is opened for one conversation: a model, or two streams that carry ACP. It
  is then a module with a switch. Its `id` is kept in people's settings, so never
  change it.
- **A new text:** add it to `src/i18n/messages.ts` in each language. See the
  README of `packages/design`.
- **A new tool:** write a component, and add it to `own-tools.tsx` with its
  workspaces and its order. It then shows on phones, in wide windows and in the
  search. Its icon goes in `icons.ts`, under its id, and its name has three
  words at most. Write about it in the folder `guide`, and name that
  page in `src/lib/guide/guide-pages.ts`, under the same id. A panel has its
  place there too. With `null`, it has no **?**, as its name says it all.
- **A module that changes what another does too:** add it to the `parts` of that
  tool in `joined-tools.ts`, and not as one more tool.
- **A new edit:** add a pure function to `edits.ts` and a command to
  `edit-commands.ts`, with what it is refused for. Dispatch it from a component.
- **Something new that Fade needs of a browser:** add it to `features.ts` in
  `src/lib/compatibility`, with a check that really tries it, and say in
  `browsers.spec.ts` which calls it needs. Add its row to
  [the table of browsers](./browsers.md). Without another way to do it, it also
  goes in `VitalFeatures`, so that people are warned.
- **`browsers.spec.ts` fails after an update:** a browser has learned something.
  Copy what the test expected to [the table of browsers](./browsers.md).
- **A new camera:** add its color matrix to `camera-color.ts` in
  `packages/images`.
- **A new section in Settings:** write a component made of `StudioSettingsRows`,
  and add it to `own-settings-sections.tsx` with its title, its icon,
  its group and its order. Lead to it with `sectionAddress` of
  `packages/design`.
- **A new tool for assistants:** describe it in `packages/mcp`, in
  `src/apps/fade.ts`, and answer it in `assistant.ts`, or in `assistant-edits.ts`
  when it edits. It then has a switch of its own on the page of the plugins,
  named by `assistant.tool.…` in `src/i18n/messages.ts`. Tell the companion of it
  too, with `pnpm vitest run told -u` in `packages/companion`. One that only a plugin
  has says what it is in `told`, and needs nothing in `packages/mcp`. The
  sliders of a module are a tool without any of this.
- **After changing an edit command:** run `pnpm vitest run assistant-edits -u`,
  which updates what assistants are told about it.
- **A new page of the guide:** add it to `apps/fade/guide`, as
  [Write documentation](../../contributing/documentation.md#add-a-page-to-a-guide)
  says. It's then in the list, in Fade's search, and there without a connection.
- **After changing how Fade looks:** take the pictures of the guide again with
  `pnpm pictures`, or one of them with `pnpm pictures -g "name of the test"`.
  They are taken from Fade itself, by `tests/pictures/guide.spec.ts`. Look at
  each that changed. Set `CHROMIUM` to use a browser other than Playwright's.
- **Another model:** add it to `models.ts` in `packages/people`, with an address
  that never changes and its hash. Check that its license allows commercial use.

## Known pitfalls

- The first deployment with `DeviceRoom` has to be `wrangler deploy`:
  `wrangler versions upload` can't make a new Durable Object. Going back to a
  version from before it isn't possible either.
- Behind a proxy, `pnpm dev` needs `NODE_USE_ENV_PROXY=1` to fetch the models
  that find people.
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

## What's next

- [Fade source map](./source-map.md): which file holds what
- [Fade architecture](./architecture.md)
