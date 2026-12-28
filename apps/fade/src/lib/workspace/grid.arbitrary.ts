import type { Part, Spot } from "./grid";
import type { PanelSpot } from "./panels";
import * as fc from "fast-check";
import { photoPart, Sides } from "./grid";
import { OwnPlaces } from "./workspaces";

/** Grids and panels for tests, as wild as what a storage may hold. */

/** Few, so that what is stored often names the panels that there are. */
export const ids = fc.constantFrom<string[]>("a", "b", "c", "d", "e", "f");
export const axes = fc.constantFrom("row", "column");
const size = fc.integer({ min: 1, max: 2000 });

/** With panels twice, empty spaces, lines of one, and any number of photos. */
export const grids: fc.Arbitrary<Part> = fc.letrec<{ part: Part }>((tie) => ({
  part: fc.oneof(
    { depthSize: "small", withCrossShrink: true },
    fc.constant(photoPart),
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
  fc.record({ _tag: fc.constant("with"), panel: ids }),
  fc.record({
    _tag: fc.constant("beside"),
    panel: fc.option(ids),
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
