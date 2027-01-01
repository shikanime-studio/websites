import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { OnScreen } from "./ask-work";
import { inputOf } from "./step-input";

describe("what a tool was given", () => {
  it("is read from anything, with the sliders and nothing else", async () => {
    await fc.assert(
      fc.property(fc.anything(), (given) => {
        const { sliders } = inputOf(given);
        expect(
          Object.values(sliders).every((value) => typeof value === "number"),
        ).toBe(true);
      }),
    );
  });

  it("names a photo only when that is another one", async () => {
    await fc.assert(
      fc.property(
        fc.stringMatching(/^[a-z]{1,8}\.jpg$/),
        fc.double({ noNaN: true }),
        (photo, exposure) => {
          const sliders = { exposure };
          expect(inputOf({ photo, ...sliders })).toMatchObject({
            ...{ photo, sliders },
          });
          expect(inputOf({ photo: OnScreen, ...sliders })).toMatchObject({
            ...{ photo: undefined, sliders },
          });
        },
      ),
    );
  });
});
