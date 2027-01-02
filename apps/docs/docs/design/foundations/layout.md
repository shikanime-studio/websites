---
position: 3
---

# Layout

A page is one plain column with a faint grid in its margins, below a header that
runs from edge to edge. Parts are divided by lines of one pixel.

| Variable                 | What it is                                       | Value   |
| ------------------------ | ------------------------------------------------ | ------- |
| `--studio-page`          | the widest that a page gets                      | `72rem` |
| `--studio-measure`       | the longest that a line of text gets             | `68ch`  |
| `--studio-header-height` | the header                                       | `48px`  |
| `--studio-path-height`   | the line that leads back                         | `40px`  |
| `--studio-tabs-height`   | the tabs at the foot of a phone                  | `56px`  |
| `--radius-element`       | the corners of keys and fields. Panels have none | `2px`   |

## Build a page

Put pages in [`StudioFrame` and `PageShell`](../components/page.md). They bring
the column, its edges and the room between parts, so a page never sets a width
of its own.

Inside the page, use Tailwind for rows, grids and gaps, on your own elements.
What an Astryx component lacks goes in its `xstyle`. The [design
package](../../../../../packages/design/README.md) says more about styling.

## One row of tabs

There are no tabs under tabs. Who looks for something would have to remember two
places, and a name in the lower row says nothing until the right one is open in
the upper row. Where a second row seems to be needed:

- **Put it in one list.** Each part folds under its name, as the tools of Fade do
  beside the photo and on a phone.
- **Have one row for both.** A panel whose parts are tabs gives them to its
  [tile](../components/tiles.md), in place of a tab with its own name.
- **Use a menu** where it is the same list with less in it, such as all photos or
  only those that were picked.

## Rules

- Start from a window of 320 pixels, and add columns when there is room.
- A page never scrolls sideways. A wide table or a long path scrolls by itself.
- Words are longer in French. What holds them grows or goes on in the next line,
  and a row of tabs or buttons scrolls and fades where it goes on, with
  `useScrollRow`. Our own words never end in dots.
- What sticks to an edge of the window adds `env(safe-area-inset-*)`, for phones
  with a notch.
