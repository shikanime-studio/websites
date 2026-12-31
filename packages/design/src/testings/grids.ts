import type { Part, Spot } from "../tiles/grid";
import type { GridChange } from "../tiles/grid-changes";
import type { PanelSpot } from "../tiles/panels";
import * as fc from "fast-check";
import { previewPart, Sides } from "../tiles/grid";
import { PreviewId } from "../tiles/panels";

/** Grids and panels for tests, as wild as what a storage may hold. */

/** Few, so that what is stored often names the panels that there are. */
export const ids = fc.constantFrom<string[]>(
  ...["a", "b", "c", "d", "e"],
  PreviewId,
);
/** What an earlier app may have called panels. */
export const earlierIds = fc.constantFrom("old", "older");
export const axes = fc.constantFrom("row", "column");
const size = fc.integer({ min: 1, max: 2000 });

/** With panels twice, empty spaces, lines of one, and any number of previews. */
export const grids: fc.Arbitrary<Part> = fc.letrec<{ part: Part }>((tie) => ({
  part: fc.oneof(
    { depthSize: "small", withCrossShrink: true },
    fc.constant(previewPart),
    fc.record(
      {
        _tag: fc.constant("space"),
        panels: fc.array(ids, { maxLength: 3 }),
        front: ids,
        isFolded: fc.boolean(),
        size,
      },
      { requiredKeys: ["_tag", "panels"] },
    ),
    fc.record(
      {
        _tag: fc.constant("line"),
        axis: axes,
        parts: fc.array(tie("part"), { maxLength: 4 }),
        size,
      },
      { requiredKeys: ["_tag", "axis", "parts"] },
    ),
  ),
})).part;

export const spots: fc.Arbitrary<Spot> = fc.oneof(
  fc.record(
    {
      ...{ _tag: fc.constant("with"), panel: ids },
      at: fc.constantFrom("before", "after"),
    },
    { requiredKeys: ["_tag", "panel"] },
  ),
  fc.record({
    _tag: fc.constant("beside"),
    panel: ids,
    side: fc.constantFrom(...Sides),
  }),
  fc.record({ _tag: fc.constant("along"), side: fc.constantFrom(...Sides) }),
);

const spot: fc.Arbitrary<PanelSpot> = fc.record(
  {
    id: ids,
    side: fc.constantFrom(...Sides),
    order: fc.nat(3),
    stretch: fc.nat(3),
    width: fc.integer({ min: 100, max: 400 }),
    height: fc.integer({ min: 100, max: 400 }),
    // Perhaps in itself, in one that is in another, or in none that there is.
    within: ids,
    tabOf: ids,
    was: earlierIds,
  },
  {
    requiredKeys: [
      ...(["id", "side", "order", "stretch"] as const),
      ...(["width", "height"] as const),
    ],
  },
);
export const panelLists = fc.uniqueArray(spot, {
  maxLength: 6,
  selector: ({ id }) => id,
});

/** Changes that people make to a grid, of panels that may not be there. */
export const gridChanges: fc.Arbitrary<GridChange> = fc.oneof(
  fc.record({
    _tag: fc.constant("fold"),
    ids: fc.uniqueArray(ids),
    isFolded: fc.boolean(),
  }),
  fc.record({ _tag: fc.constant("reveal"), id: ids }),
  fc.record({
    _tag: fc.constant("move"),
    ids: fc.uniqueArray(ids),
    spot: spots,
  }),
  fc.record({
    ...{ _tag: fc.constant("resize"), ids: fc.uniqueArray(ids) },
    ...{ axis: axes, size: fc.integer({ min: 1, max: 2000 }) },
    seen: fc.uniqueArray(ids),
  }),
  fc.record({ _tag: fc.constant("putBack"), id: ids }),
);
