---
sidebar_position: 16
sidebar_label: Studio site
---

# Studio site

`www` is the studio's front page, at
[shikanime.studio](https://shikanime.studio) and `www.shikanime.studio`. It is
one page that says what the studio makes and for whom, and leads to its apps.

## What is on it

| Section   | What it says                                              |
| --------- | --------------------------------------------------------- |
| Opening   | what you can do with the apps, beside the painted cubes   |
| Mission   | what the studio does, why, and for whom                   |
| Ecosystem | the apps: what each does, for whom, and a link to open it |
| Contact   | the email address, careers, and the footer                |

Each section fills the screen, and scrolling comes to rest on it. The header
leads to each section and marks the one on show. **Apps** leads
straight to the other apps.

**Dark** switches between light and dark, and the browser remembers it. Without
a choice the page follows the system.

## Change what it says

- **The apps:** their names and addresses are in `packages/design/src/apps.ts`,
  which every app shares. Their descriptions are in `src/data/products.ts`.
- **The sections:** one component each in `src/components`.

The site measures how it is used with Mixpanel, including recordings of
sessions.

Next: [how it is built](./architecture) and [how to work on it](./technical).
