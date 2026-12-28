---
sidebar_position: 16
sidebar_label: Studio site
---

# Studio site

`www` is the studio's front page, at
[shikanime.studio](https://shikanime.studio) and `www.shikanime.studio`. It is
one page that says what the studio dreams of and makes, and leads to its apps.

## What is on it

| Section   | What it says                                              |
| --------- | --------------------------------------------------------- |
| Opening   | "Let's make life fun again", beside the painted cubes     |
| Mission   | the studio's dream, what it does for it, and with whom    |
| Ecosystem | the apps: what each does, for whom, and a link to open it |
| Contact   | the email address and careers                             |

Each section fills the screen, and scrolling comes to rest on it. The header
leads to each section and marks the one on show. **Apps** leads
straight to the other apps.

Without a choice of theme, the page follows the system.

## Language and theme

The site is in English, French and Japanese. It starts in the language your browser
asks for. Change it in
**Settings**, the key with the two sliders in the header, where the theme is
too: the other apps follow. Each language has
its own address, `/`, `/fr/` and `/ja/`, so a link to one stays in it.

## Change what it says

- **The apps:** their names and addresses are in `packages/design/src/apps.ts`,
  which every app shares. What each is for is in
  `packages/design/src/i18n/studio-words.ts`.
- **The words:** all of them, in every language, are in `src/i18n/messages.ts`.
- **The sections:** one component each in `src/components`.

The site measures how it is used with Mixpanel, including recordings of
sessions.

Next: [how it is built](./architecture) and [how to work on it](./technical).
