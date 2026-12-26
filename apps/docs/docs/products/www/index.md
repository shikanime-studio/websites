---
sidebar_position: 16
sidebar_label: Studio site
---

# Studio site

`www` is the studio's front page, at
[shikanime.studio](https://shikanime.studio) and `www.shikanime.studio`. It is
one page of slides that says what the studio makes and leads to its apps.

## Move through it

Scroll, use the numbers at the side, or the keys:

| Key                        | What it does              |
| -------------------------- | ------------------------- |
| `↓`, `Page Down`, `Space`  | next slide                |
| `↑`, `Page Up`             | previous slide            |
| `Home`, `r`                | first slide               |
| `End`                      | last slide                |
| `g`                        | shows the grid            |

On a small window, where a slide is taller than the screen, the keys scroll as
usual.

**Dark** switches between light and dark, and the browser remembers it. Without
a choice the page follows the system.

## Change what it says

- **The apps:** `src/data/products.ts`. Choosing one in the table shows its
  description.
- **The slides:** one component each in `src/components`, listed in
  `src/data/slides.ts`.

The site measures how it is used with Mixpanel, including recordings of
sessions.

Next: [how it is built](./architecture) and [how to work on it](./technical).
