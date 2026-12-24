import type { Overlay } from "./overlay";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { framingOf, wholePhoto } from "./framing";
import { builtinPlugins } from "./plugins";
import { frameCrop } from "./plugins/crop";

const photo = { width: 300, height: 200 };
const overlay: fc.Arbitrary<Overlay> = fc.record({
  modules: fc.constantFrom<Overlay["modules"][]>(
    {},
    { light: { exposure: 1 } },
    { crop: { left: 0 } },
    { crop: { left: 0.25 } },
    { crop: { left: 0.5, turns: 1 } },
  ),
  opacity: fc.constantFrom(0, 1),
  mask: fc.constant({ kind: "all" }),
});

describe("framingOf", () => {
  it("uses the lowest crop that cuts anything, or shows the whole photo", async () => {
    await fc.assert(
      fc.property(fc.array(overlay), (overlays) => {
        const crop = overlays
          .map(({ modules }) => modules.crop)
          .find((values) => values?.left);
        const whole = {
          ...{ left: 0, top: 0, right: 0, bottom: 0 },
          ...{ angle: 0, turns: 0, mirrored: 0 },
        };
        expect(framingOf(overlays, builtinPlugins, photo)).toEqual(
          crop ? frameCrop(photo, { ...whole, ...crop }) : wholePhoto(photo),
        );
      }),
    );
  });
});
