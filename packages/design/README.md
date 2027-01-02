# @shikanime-studio/design

The studio's design system: an instrument panel. Warm matte greys carry the
frame, 1px hairlines divide it, and one signal orange says what is on, what is
chosen, and what to press.

It is a theme of [Astryx](https://github.com/facebook/astryx), with the parts
that Astryx has no component for. Every app and every site takes it the same
way. Colours, fonts, corners and speeds are Astryx's own CSS variables. Only the
measures that it has no word for begin with `--studio-`.

## What is shared

| Layer    | File                   | Owns                                                        |
| -------- | ---------------------- | ----------------------------------------------------------- |
| Colour   | `src/theme/palette.ts` | Every colour, in light and dark. The one place to change it |
| Parts    | `src/parts.css`        | Keys, labels, lights, grids, readouts, header               |
| Text     | `src/prose.css`        | Written pages, with `.prose`: Docs, and the guides of apps  |
| Reading  | `src/reading.css`      | What `StudioReading` puts around them: the lists of pages   |
| Theme    | `src/theme/studio.ts`  | The same look for Astryx, through `defineTheme`             |
| Tiles    | `src/tiles.css`        | `StudioTiles`, for an app that has them, after `styles.css` |
| Graph    | `src/graph.css`        | `StudioGraph`, for an app that has it, after `styles.css`   |
| Styles   | `src/styles.css`       | All of the above with Astryx and Tailwind, for an app       |
| Marks    | `src/marks.ts`         | The logo of each product                                    |
| React    | `src/components/`      | Header, path, tabs, panels, states, pages, settings, logo   |
| Words    | `src/i18n/`            | The languages, and the words of the shared parts            |
| Settings | `src/settings/`        | The settings page of every app, and the theme               |
| Tiles    | `src/tiles/`           | Panels in tiles that people move: the grid, and where it is |
| Graph    | `src/graph/`           | Steps with branches: the places, the drawing, and dragging  |
| Router   | `src/router/`          | How an app moves between its pages without reloading        |
| Build    | `src/vite.ts`          | How an app's StyleX is compiled, and where its rules land   |

The [design system](../../apps/docs/docs/design/index.md) in the docs shows each
component live, with its options, and says when to use it.

## The look

| Colour       | Light     | Dark      | For                                         |
| ------------ | --------- | --------- | ------------------------------------------- |
| `canvas`     | `#f2f1ec` | `#141413` | The ground of a page                        |
| `surface`    | `#eae8e1` | `#1d1d1b` | A raised or pointed-at part                 |
| `ink`        | `#1a1a1a` | `#f2f1ec` | Text                                        |
| `muted`      | `#666560` | `#8e8d86` | Second-rank text and labels                 |
| `hairline`   | `#d1cfc7` | `#2e2e2b` | The lines of the frame                      |
| `outline`    | `#85837b` | `#6f6e68` | The edge of a field, visible without text   |
| `signal`     | `#ff4d00` | `#ff4d00` | The orange to fill with                     |
| `on-signal`  | `#1a1a1a` | `#1a1a1a` | What is written on the orange               |
| `signal-ink` | `#b83700` | `#ff4d00` | The orange to write with, darker when light |

- **Orange is a signal.** It marks state, focus and the one main action of a
  view. It is never decoration, and never a large ground.
- **Two typefaces.** Inter says things. JetBrains Mono, small, spaced and in
  capitals, labels them: numbers, states, keys, table heads.
- **Lines, not shadows.** Panels are square and share 1px hairlines. Keys and
  fields are eased by 2px. Nothing floats but menus and dialogs.
- **A key looks like one.** The main action of a view is orange, the others have
  an ink line around them, and a small one is underlined. A label is none of
  these, so nobody has to try what can be pressed.
- **Few keys.** A view shows what can be done now. What is for later, or rare,
  waits in a menu or in a part that opens.
- **A dialog gives the page back.** It closes, the focus returns, and what was
  made shows up there with a way to open it. It never leads to another page.
- **Titles are tight.** Weight 600, spacing −0.03em or less, one display line a
  page.
- **Progress is a track.** A step that is done is ink, the one under way is
  orange, the rest are lines (`studio-step`, `studio-step-number`).
- **Motion is mechanical.** A key goes down by 1px. A light pulses only on what
  runs right now. Everything stops for those who ask for less motion.
- **Two speeds.** What changes in its place takes `--duration-fast`, and
  what comes in takes `--duration-medium-min`. They are Astryx's own
  `--duration-fast` and `--duration-medium-min`.
- **Labels are true.** A number, a state or a version on the panel is a real
  one.

## The logos

The studio has its cubes (`src/mark.ts`), and each product a mark of its own
(`src/marks.ts`), made from one such cube.

- **One orange, no ground.** A mark is flat `signal`, on light and on dark
  alike. Only an icon on a home screen has a ground, the dark `canvas`.
- **Faces, not lines.** Its edges are upright or at 30 degrees, and one narrow
  gap parts two faces. It has to be told apart at 16px.
- **Each app shows its own.** `<StudioMark app="Fade" />` is in the app's header
  and beside its name in the list of apps, as in its tab and on the home screen.
  Without `app` it is the studio's, for shikanime.studio and for what speaks for
  all apps, such as the sign-in.

[`icons`](../icons) draws the icons of the apps from them.

## In an app

```css
@import "@shikanime-studio/design/styles.css";
```

```tsx
import { studioTheme } from "@shikanime-studio/design/theme";

<html lang="en" data-astryx-theme="studio">
  …
</html>;
<Theme theme={studioTheme}>…</Theme>;
```

`StudioDocument` and `StudioRoot` of `packages/foundation` do both. A site whose
pages are written when it is built has `StudioWrittenRoot` instead, and takes
`@shikanime-studio/design/written.css` after `styles.css`: a paragraph then has
the size of what it stands in. A part that is dark in both modes is in a
`<Theme mode="dark">` of its own.

A row of tabs or buttons that can be longer than a phone is wide takes
`useScrollRow`, and `overflow-x: auto`. It scrolls with a finger and a wheel, and
fades on the side that has more. Never cut the words of a button short: a name
that someone gave may end in dots, our own words may not.

```tsx
<StudioHeader
  brand={{
    name: "Reiya",
    href: "/",
  }}
  links={[
    {
      href: "/explore",
      label: "Explore",
      icon: <Compass />,
      active: pathname === "/explore",
    },
  ]}
  news={<NewsBell accountsSite={ACCOUNTS_SITE} app="reiya" />}
  settings="/settings"
  user={<StudioUserMenu user={user} signIn="/login" onSignOut={signOut} />}
  renderLink={({ href, children, ...rest }) => (
    <Link to={href} {...rest}>
      {children}
    </Link>
  )}
/>
```

An app that people sign in to takes `AppHeader` of `packages/foundation`
instead, which brings the bell, the settings and the user by itself. The header
adds the theme and the language, behind the key of the settings.

`renderLink` is how a router participates: the components never import
TanStack Router, so the same header works in a static page, a
client-only editor or a server-rendered app.

## One frame for every page

```tsx
<StudioFrame header={<Navbar />}>
  <PageShell>
    <StudioPageHeader
      kicker="Your list"
      title="Following"
      lede="The artists you keep coming back to."
    />
    …
  </PageShell>
</StudioFrame>
```

- **The header** has one order in every app: the logo, the app's name, **Home**,
  the app's other pages (`links`), and then keys in groups: what the app itself
  needs (`actions`), what every app has (the `search`, the bell (`news`) and
  the `settings`, which open the theme and the language too), and the `user` in
  the corner. The links are the same on every page of an app: what can't be
  opened yet is greyed. Every icon is 16 px. An app without accounts leaves out
  the bell and the user. The others never do. The logo and Home lead to the
  app's first page, `brand.href`, and the name opens the list of apps. What
  isn't opened every day comes last (`more`: the guide and what is new). On a
  phone it is in that list, in a part of its own above the apps. The header adds
  Home itself: `links` never has the first page. An app whose first page has a
  better name gives `brand` its `label` and `icon`, as Fade does with Projects.
- **Words in a wide window, icons in a narrow one.** Every link has both, and
  the header turns from one to the other at the same width in every app. A page
  that can't be opened yet is greyed with the reason (`disabledMessage`), so the
  links stay where they are.
- **The header runs from edge to edge**, so that the logo and the user stay
  where they are from one app to the next. Only the page below it has a column.
- **A phone comes first.** There the header holds one line at 320px: the logo,
  the app's name and light, icons for the actions, and the squares for the other
  apps, and the user's. What stands in for the links goes in `menu`.
- **On a phone it is an app.** An app with more than one page gives
  `StudioFrame` its `tabs`: a `StudioTabBar`, at the foot of the screen, with
  `home` first and the places people go most, five at most, and six only when
  their names are short in every language: try 320px. It replaces the
  header's links there. It is the same on every page, and holds no tools: an
  editor has those in a row of its own above it. A page that needs an account is
  greyed until someone signs in, with `disabledMessage`.
  `<StudioHead name="…" />` in the document's head lets the app fill the screen
  and open from the home screen; it needs
  `public/site.webmanifest`, `public/apple-touch-icon.png` and the manifest's
  icons. What sticks to an edge adds `env(safe-area-inset-*)`.
- **A finger and an eye need room.** Under 768px the type scale is a step
  larger: 12, 14, 16 and 18px for `xs` to `lg`, and no text is smaller than
  12px. For a finger, Astryx's keys are 40, 44 and 48px high. `styles.css` does
  both, so write `text-xs` and `size="sm"`, never sizes in pixels. A link that
  stands alone gets `min-h-10`. What only shows under a mouse, such as arrows
  over a row, stays away on a phone (`pointer-fine:`).
- **A phone sends links its own way.** `useShareSheet()` gives a function that
  opens the phone's share sheet, or `null` where there is none or a mouse is in
  use. Sharing is then the first key, and copying the link the second.
- **`testOnPhones` of `packages/config`** holds every app to this, from 320px
  up.
- **A line leads back** from every page below those that the header leads to. The
  page puts a `StudioPath` before its `PageShell`: the pages above it, each a
  link, then its own name. It stays under the header while the page moves, and a
  long one moves sideways and shows its end. A link there goes up, whatever was
  open before; the browser's own button goes back. No page draws a back link of
  its own. Fade alone has no such line, since it takes room from the photo: a key
  in its header leads back to the open photos.
- **Without a connection** every app says so once, over the page: `StudioSurface`
  of `packages/foundation` does it. What can't be done then is greyed with the
  reason. `useIsOnline()` tells a component.
- `useTypedText(kept, keep)` is for a field whose text is in the address, such as
  a search. The field never waits for it.
- **There is no footer.** The other apps are in the header. The
  terms, the privacy page and the legal notice are in the settings of every app.
- **The grid stays in the margins.** Every `.studio-frame` draws it, and the
  column of the page covers it, so no line runs behind what is read. In a window
  no wider than the column there is none. A page without a frame takes
  `.studio-blueprint`. A site with a wider column gives its width as
  `--studio-sheet`, as Docs does. `testOnPhones` checks it in wide windows too.
- **The page** is one column, `--studio-page` wide, in a `.studio-shell`. It opens
  with a label, one title, and a line of text, over a hairline.
- **No numbers** on labels, sections or cells, unless they count something real.
- `src/apps.ts` is the one list of apps. An app joins it when it is online.

An editor that fills the window, such as Fade, has the same header, and no
frame: the photo has the room. On a phone its tabs are its tools.

## One set of languages

The apps speak English, French and Japanese (`src/i18n/languages.ts`). Only the
docs are in English alone. The first page is in
the language that the browser asks for. A choice in the header is kept in one
cookie for all of `shikanime.studio`, so the other apps follow.

An app writes its words once in each language, in `src/i18n/messages.ts`:

```ts
import { defineCatalogs } from "@shikanime-studio/design/i18n";

export const { catalogs, useWords, wordIn } = defineCatalogs({
  en: { "files.count": "{count, plural, one {# file} other {# files}}" },
  fr: { "files.count": "{count, plural, one {# fichier} other {# fichiers}}" },
  ja: { "files.count": "{count}件のファイル" },
});
```

```tsx
// Once, in the root of the app, whose page has `<html lang={useLanguage()}>`.
export function Root() {
  return (
    <StudioI18n catalogs={catalogs}>
      <Files count={3} />
    </StudioI18n>
  );
}

export function Files({ count }: { count: number }) {
  const t = useWords();
  return <p>{t("files.count", { count })}</p>;
}
```

- The compiler refuses a language that misses a message. `catalogFaults`, in the
  app's `messages.spec.ts`, finds an empty one and a lost blank.
- `studioWordsLint`, in the app's ESLint config, refuses words written straight
  into a component.
- A message is a whole sentence. The order of words is not the same everywhere,
  so never glue pieces together.
- French puts a no-break space before `:`, `;`, `?` and `!`, and inside `« »`.
  `catalogFaults` finds the ones that are plain.
- "Ask" is for the assistant only, and "AI" is said nowhere: see
  [Words](../../apps/docs/docs/design/foundations/words.md). `catalogFaults`
  finds both. Its `ofAi` lists the keys of messages that are of AI itself, and
  `ofAssistant` finds those about the assistant that do not name it.
- Dates and numbers take `formattingTag[useLanguage()]`.
- Outside of a component, `wordIn(currentLanguage(), key)` gives the words, for
  the title of a page.
- An app whose pages are written when it is built has them once for each
  language, at `/`, `/fr/` and `/ja/`: the `pages` of `studioApp` in
  `packages/config` makes them, and `StudioWrittenHead` leads a reader from `/`
  to theirs.
- `StudioApps`, `StudioUserMenu` and Astryx's parts bring their
  own words.

## One settings page

Every app has the same page behind the key in its header, at `/settings`,
with the app's own sections after those that all apps share. The theme and the
language are not on it: each has a key in the header of every page, and under
768 px both are in a panel that the key of the settings opens, over a link to
the page.

```tsx
import {
  StudioSetting,
  StudioSettings,
  StudioSettingsRows,
} from "@shikanime-studio/design/settings";

<StudioSettings
  above={[{ href: "/", label: words.home }]}
  lists={[
    {
      title: "Fade",
      entries: [
        {
          id: "drive",
          title: t("drive"),
          icon: <Cloud size={16} />,
          content: (
            <StudioSettingsRows>
              <StudioSetting name={t("drive.sync")} hint={t("drive.syncWhy")}>
                <DriveSwitch />
              </StudioSetting>
            </StudioSettingsRows>
          ),
        },
      ],
    },
  ]}
/>;
```

- It is a list of sections in groups, and one section at a time: beside the
  list, or on a phone in its place. The first group, "Every app", has the theme
  and the language, and links to the terms, the privacy page and the legal
  notice (`ownLegalPath`). An app that people sign in to has them inside, at
  `/legal/privacy`. The others lead to the studio's site (`legalAddress`). The
  texts are once for all, in `packages/foundation/src/legal/texts`.
- The open section is in the address, as `?section=drive`. A route that checks
  its search has to let `section` through. `sectionAddress` writes a link to
  one.
- An entry with an `href` in place of `content` leads straight to a page.
- An entry that is `within` another one, by its `id`, is not in the list. The
  content of that one leads there, with a `StudioSettingWay`, and it leads back.
- An app that people sign in to takes `AppSettings` of `packages/foundation`
  instead. It has the notifications of each app too, and leads to the guide and
  to what is new.
- Accounts has it at `/preferences`: its `/settings` is the account.
- The theme and the language are each one cookie for all of `shikanime.studio`.
  The server writes them on `<html>`, so nothing flashes, and a page that comes
  back into view takes up what was chosen in another app.
- The studio site and Docs have nothing of their own to set:
  `StudioSettingsPanel` opens over the page, and `StudioWrittenHead` goes in the
  head, as their pages are written when they are built.
- `testSharedSettings` of `packages/config/settings-page` checks all of it in an
  app's browser tests.

## Moving between pages

An app never loads itself again to show another of its pages: that throws away
what is on the screen. Astryx's buttons and links do it unless they are told
which link to use, so every app on TanStack Router starts like this:

```tsx
import {
  RouterLink,
  studioRouterOptions,
} from "@shikanime-studio/design/router";

createRouter({ routeTree, context: {}, ...studioRouterOptions });

<LinkProvider component={RouterLink}>…</LinkProvider>;
```

`RouterLink` leaves to the browser what is not a page of the app: other sites,
downloads, new tabs, and what the server answers under `/api` and `/rpc`. The
options turn on view transitions from one page to another. The header keeps its
place meanwhile, as long as it stays mounted in the root, outside the `Outlet`.

A window over the page belongs in the address too, so that the back button of a
phone closes it instead of leaving. `useWindowInAddress("open")` does that, for
a route whose `validateSearch` lets `open` through. What else changes in the
address while it is open, such as a week that is leafed to, stays when it
closes.

So does how a page is looked at: its tab, filter or order. `useViewInAddress`
keeps one of these, and a change takes the place of the one before, so going back
leaves the page. The skill `add-page` has the rules.

A document that does load, on the site or in links, gets the same transition
from `parts.css`.

In an app, Tailwind's `transition-*` has the right speed by itself, so never add
a `duration-*` in numbers. What comes in takes `animate-fade-in`, and what rises
from the foot of a phone takes `animate-sheet-in`.

## Lists that can grow

`StudioLongList` of `@shikanime-studio/design/list` draws only what is in sight,
with TanStack Virtual. Use it for every list that people add to. It is a plain
list up to 60 things, and takes the same `ul` classes. Docs tells more, under
"Long list".

## While something loads

A page never stays blank, and never says that there is nothing, or that someone
is signed out, before it is known.

| What is waited for              | What shows                              |
| ------------------------------- | --------------------------------------- |
| The next page                   | `StudioPageLoading`, through the router |
| What stands under a known title | `StudioContentLoading`                  |
| Cards with a picture            | `StudioCardsLoading`, in their own grid |
| A list                          | `StudioRowsLoading`, with their height  |
| A form under its title          | `StudioFormLoading`                     |
| One panel                       | `StudioBlockLoading`, with its height   |
| A picture with an address       | `StudioPicture`, `StudioAvatar`         |
| A picture that the app draws    | `StudioPictureLoading`                  |
| A photo, a tool, an answer      | `StudioLoading`                         |
| The work of a button            | `StudioActionButton`                    |
| One that goes when it is done   | Its own `isLoading`                     |

```tsx
<>
  <h1 className="studio-heading">{t("security")}</h1>
  <Part reads={[sessionsAtom]} waiting={<StudioContentLoading />}>
    <Security />
  </Part>
</>
```

- `Part` and `Loaded` of `packages/foundation` show it, and say why when it can't
  be read, with a way to try again. Lint refuses a `Suspense` with a `fallback`,
  a `Skeleton` that an app draws by itself, and an outline that is not given to
  one of them as `waiting`.
- They are made of `StudioTogether`: a part shows **all at once**. It waits for
  what it reads, for the pictures in it that are in sight, and for the smaller
  parts in it. What takes longer than that comes after it, by itself.
- What is there within 0.2 s shows no outline before it, and an outline that
  showed stays for 0.3 s at least. Pictures and smaller parts are waited for
  during 1 s. `StudioWaits` changes these times for a page: in Fade's editor,
  each photo shows as soon as it is there.
- The title stays outside of the `Part`, and what reads the data is a component
  inside of it. A page that suspends as a whole takes its title away,
  or keeps the page before it on the screen.
- `studioRouterOptions` shows the outline of a page that takes more than 0.3 s,
  under the same header. `StudioLoading` waits 0.2 s, so that what is quick does
  not flash.
- An outline is as tall as what takes its place, so that nothing below it moves.
  Where that is not known, what is below waits too ("Nothing jumps" in the
  skill `add-page`).
- A picture has a ring in its place until it is there, and an icon if it can't be
  shown. Lint refuses an `img` or an `Avatar` with an address of its own.
- `useStudioUser()` is `undefined` until it is known who is there. That is
  loading, not signed out.

## Styling an app

One rule for every app, and it is the one Astryx's own styling guide gives:

1. **A prop, if there is one.** `width="100%"`, `maxLines={1}` and
   `textWrap="balance"` need no styles at all.
2. **StyleX on an Astryx component.** What no prop covers goes in
   `stylex.create()`, with the typed tokens, and onto the component as
   `xstyle`.
3. **Tailwind for layout.** Rows, grids, gaps and placement go on the app's own
   elements, wrapped around the component when it has to be moved.

`className` does not go on an Astryx component.

```tsx
import { Button } from "@astryxdesign/core/Button";
import { spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({
  action: { marginBlockStart: spacingVars["--spacing-2"] },
});

<div className="flex gap-3">
  <Button label="Save" variant="primary" xstyle={styles.action} />
</div>;
```

The app compiles it with `studioStylex()` from `@shikanime-studio/design/vite`,
before `react()` in `vite.config.ts`, and in `vitest.config.ts` when its tests
render components. In development the rules come from `/virtual:stylex.css`,
which the root route links to, and a script of the plugin brings those of code
that is loaded later. `studioHead` of the foundation package adds both.

## Keys without words

Every icon that stands alone says in a bubble what it does, under a mouse and
with the keyboard. `StudioIconButton` does it by itself, with its label. A key
that has its words only where there is room gives `isIconOnly`:

```tsx
<>
  <StudioIconButton icon={<Trash2 />} label={t("delete")} onClick={remove} />
  <StudioIconButton
    icon={<Bot />}
    isIconOnly={isSmall}
    label={t("assistant")}
  />
</>
```

- The linter refuses an `IconButton`, or a button with `isIconOnly`, that has no
  `tooltip`.
- An icon that is not a key, such as a mark on a photo, goes in Astryx's
  `Tooltip`. One beside its own words is `aria-hidden` and needs none.
- A key that opens a panel with `popoverTarget` takes `PanelBubble`, which waits
  for the panel to close. Astryx's own raises an error there.
- A tap does what the key does, and shows no bubble. What a phone needs to know
  is in words on the page, or behind a `StudioExplain`.

## What a name does not explain

`StudioExplain` is a question mark that leads to the page of the guide about a
thing. It goes beside the title of what it explains:

```tsx
<StudioExplain href="/guide/tools/curve" label={t("explain", { name })} />
```

The page says first what the thing does, then how to go about it. Leave it out
where the name says enough. A reason why something can't be
used now is not for it: that stands beside the key.

## How an action went

Everyone sees that their press did something: that it started, and then that it
worked or failed.

- A button that is still there afterwards is a `StudioActionButton`. It turns a
  ring, then shows a tick or a "!" for two seconds. Its size stays.
- Where the result is in sight, such as a row that goes, a window that closes or
  a page that opens, that is the sign. The button only needs `isLoading`.
- What is gone or done elsewhere gets a toast.
- Why it failed is always in words, in a toast or beside the button.

```tsx
const { action, change } = useChange();

<StudioActionButton label={t("save")} onClick={save} state={action} />;
```

`packages/foundation/task` has `actionOf` for a `Task`, and `actionOfResult` for
the answer of an atom.

## What can't be used now

`StudioOff` greys what can't be used, in its place, with a short label that says
why and opens what helps. Without a `reason` it only shows what is in it:

```tsx
<StudioOff reason={reason}>
  {(off) => <Button {...off} label={t("add.folder")} />}
</StudioOff>
```

Many things that lack the same go in one `StudioOff`, without a function. A
`link` in the reason stands beside the label, and leads to where it is put
right. Apps have it from `packages/foundation`, as `needing` and `Off`. What is
wrong in a tile is the `trouble` of its panel: a warning sign on its title, and
words in the tile. Nothing of it is in the header. Test for a feature before the
press, never for the name of the browser.

## Rules

- Astryx's design system stays whole. The look goes in through `defineTheme`,
  never through CSS aimed at the inside of a component, and never through
  Astryx's private `--_*` variables.
- After a change to `src/theme/studio.ts`, run `pnpm build:theme`. The built
  files beside it are committed, and `pnpm test` fails when they are stale.
- One look for every app. An app has no colours, corners or fonts of its own:
  it uses the theme's tokens, and keeps only its logo and its content.
- `bg-accent-bg` is the orange to fill with, `text-accent` the one to write
  with. The tests hold every pair to WCAG AA: 4.5 for text, 3 for lines.
- No Tailwind utility classes in this package. Tailwind does not scan
  `node_modules`, so the shared components use the CSS classes defined in
  `parts.css`; apps may still use utilities in their own files.
