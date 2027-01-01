import * as fc from "fast-check";
import { expect, it } from "vitest";
import { InfoTools, panelOf } from "./info-tools";

it("has what is known of a photo in one panel, and all else in its own", async () => {
  const known = new Set<string>(InfoTools);
  await fc.assert(
    fc.property(
      fc.oneof(fc.constantFrom(...InfoTools), fc.string()),
      (tool) => {
        expect(panelOf(tool)).toBe(known.has(tool) ? "info" : tool);
      },
    ),
  );
});
