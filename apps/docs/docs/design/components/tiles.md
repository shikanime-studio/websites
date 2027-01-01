---
position: 23
---

# Tiles

A window in parts that people arrange: they drag a panel by its tab, fold it to
its name, and pull at the lines between. The one that all is about, the preview,
is always there and takes the room that is left.

```example
StudioTiles
```

## When to use it

- For an editor, or another page that fills the window and has many tools beside
  one thing. Fade has them around the photo.
- Not on a phone, where nothing has room beside something else. Show one panel
  at a time there, as Fade does.
- For a page that is read from top to bottom, use [panels](./panel.md). For a few
  lists in one place, use [tabs](./tabs.md).

## Options

```props
StudioTiles
```

## Set it up

1. Import the styles after those of the design system:

   ```css
   @import "@shikanime-studio/design/styles.css";
   @import "@shikanime-studio/design/tiles.css";
   ```

2. Say of each panel at which side it starts and how large, as a `PanelSpot`. One
   of them has the id `preview`.

3. Make the first grid of `previewPart` with `complete`, which puts every panel
   where it says that it starts.

4. Keep the grid, and take each change with `changeGrid`. To store it, use
   `PartSchema`, and read it back through `mend` and `complete`: a panel that is
   new since then comes along, and one that is gone keeps its spot.

They are in `@shikanime-studio/design/tiles/grid` and
`@shikanime-studio/design/tiles/grid-changes`, without React.

## Something is wrong in a tile

Give its panel a `trouble`. A warning sign then takes the place of the icon on
its title, also while the tile is folded or behind another one, and the bubble
of the title says all of it (`said`). The `notice` is told in the tile, under
what it shows, so that nothing in it moves when the notice comes. Start it with
a [short label](./trouble-text.md#a-short-label) that opens the rest. Leave the
notice out where the tile says it by itself, as [greyed tools](./off.md) do.

## Good to know

- Everything that is dragged can be done with the keyboard too, but for moving a
  panel. Offer that elsewhere, as Fade does in its search: a `move` with a spot.
- `within` has a panel shown in another one until it is dragged out, and `tabOf`
  has it start as a tab. `was` names a panel of before that it took the place of.
- A panel that is in parts gives them as `tabs`, which stand in the row of the
  tile in place of its name. So no tile has [tabs under
  tabs](../foundations/layout.md#one-row-of-tabs). Give each the role `tab` and
  the class `studio-tiles__own`.
- The name of a panel has three words at most, in every language, so that it fits
  in its tab.
- A panel that is moved starts anew only when it comes to the front or goes
  behind. The preview never does, so a video goes on.
- `usePanelDrag` makes something else in a panel drag it, such as the tab of a
  group. `usePointerDrag` is for other things that go into the tiles: give
  `mark` where they would go.
- The tests hold a grid to this, whatever is done to it: every panel is in it
  once, no box lies over another, and there is no gap.
