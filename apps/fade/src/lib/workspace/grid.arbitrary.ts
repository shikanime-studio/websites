import type { Spot, StoredPart } from "./grid";
import type { PanelSpot } from "./panels";
import * as fc from "fast-check";
import { Sides } from "./grid";
import { PreviewId } from "./panels";
import { OwnPlaces } from "./workspaces";

/** Grids and panels for tests, as wild as what a storage may hold. */

/** Few, so that what is stored often names the panels that there are. */
export const ids = fc.constantFrom<string[]>(
  ...["a", "b", "c", "d", "e"],
  PreviewId,
);
/** What an earlier Fade may have called panels. */
export const earlierIds = fc.constantFrom("old", "older");
export const axes = fc.constantFrom("row", "column");
const size = fc.integer({ min: 1, max: 2000 });

/** With panels twice, empty spaces, lines of one, and any number of previews. */
export const grids: fc.Arbitrary<StoredPart> = fc.letrec<{ part: StoredPart }>(
  (tie) => ({
    part: fc.oneof(
      { depthSize: "small", withCrossShrink: true },
      fc.constant({ _tag: "photo" }),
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
  }),
).part;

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
    places: fc.subarray([...OwnPlaces], { minLength: 1 }),
    // Perhaps in itself, in one that is in another, or in none that there is.
    within: ids,
    tabOf: ids,
    was: earlierIds,
  },
  {
    requiredKeys: [
      ...(["id", "side", "order", "stretch"] as const),
      ...(["width", "height", "places"] as const),
    ],
  },
);
export const panelLists = fc.uniqueArray(spot, {
  maxLength: 6,
  selector: ({ id }) => id,
});
