---
position: 2
---

# Header

The bar on top of every app has one order: the logo, the name of the app and its
pages. Then come the keys, in groups: the app's own, what the studio has to tell
([the warning sign](./attention.md) while something is wrong, the search and
the bell), how it looks and works (theme, language, settings), and who is
signed in.

```example
StudioHeader
```

## When to use it

- Once in every app, in its root.
- An app that people sign in to takes `AppHeader` of
  [`packages/foundation`](../../../../../packages/foundation/README.md), which
  brings the bell, the settings and the user by itself.

## Options

```props
StudioHeader
```

## Good to know

- The first press of Tab shows a key that leads past the header, to the page.
- In a narrower window the links are icons, so each has both an icon and a word.
- A page that can't be opened yet stays, greyed, with the reason in its
  `disabledMessage`.
- Give it the same `links` on every page, so that nothing moves or goes away.
- It adds the key of the settings itself. It opens the theme, the language and
  the way to all settings, so neither has a key of its own.
- `install` puts the app on the device, from what the key of the settings opens.
  `AppHeader` brings it, and with it the card that invites who comes back on a
  later day, on the first page of the app only. One answer is enough for good.
  An app that nobody opens for long, such as Support, has
  `invitesToInstall="never"`.
- `search` adds the key of the search. On a phone there is no room for it, so it
  is the first line behind the name of the app. `AppHeader` brings the search
  itself: an app only says what can be found in it.
- Every icon in it is 16 px, whatever size it was given.
- It adds **Home** itself, so `links` never has the first page.
- The name of the app opens the list of all apps, from
  `packages/design/src/apps.ts`. On a phone it has two named parts: the app's
  own pages that aren't opened every day, its `more`, and then the apps.
  `AppHeader` puts the guide and what is new there, after those of the app.
- A page of `links` with a `purpose` keeps its place among the tabs, and is
  behind the app's name too. Fade does this with Modules, which comes before
  Export.
- `renderLink` lets your router open the pages, without loading the app again.
- On a phone the links go away. Give them to [the tab bar](./tab-bar.md).
