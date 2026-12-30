import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { presetLookOf } from "../edits/preset-step";
import { plugins } from "../plugins/plugins";
import { faultsOfSettings } from "./settings-faults";

const all = plugins.flatMap(({ id, params }) =>
  Object.entries(params).map(([param, spec]) => ({ id, param, spec })),
);
const isForAll = (id: string) => id in presetLookOf({ [id]: {} });

/** One slider of Fade, and how far along it is. 0 to 1 is on it. */
const setting = fc.record({
  slider: fc.constantFrom(...all),
  along: fc.double({ min: -1, max: 2, noNaN: true }),
});

describe("the settings of a preset that is sent", () => {
  it("are fine where each is on a slider that suits any photo", async () => {
    await fc.assert(
      fc.property(setting, ({ slider: { id, param, spec }, along }) => {
        const value = spec.min + along * (spec.max - spec.min);
        const isInside = value >= spec.min && value <= spec.max;
        const faults = faultsOfSettings({ [id]: { [param]: value } });
        expect(faults.map(({ _tag }) => _tag)).toEqual(
          !isForAll(id) ? ["own"] : isInside ? [] : ["outside"],
        );
      }),
    );
  });

  it("are not when Fade has no such module or slider", async () => {
    const names = fc.oneof(
      fc.string(),
      fc.constantFrom("__proto__", "toString", "constructor"),
    );
    const light = plugins.find(({ id }) => id === "light")!;
    await fc.assert(
      fc.property(names, fc.double({ noNaN: true }), (name, value) => {
        const params = Object.fromEntries([[name, value]]);
        if (!plugins.some(({ id }) => id === name)) {
          expect(
            faultsOfSettings(Object.fromEntries([[name, { amount: value }]])),
          ).toEqual([{ _tag: "unknown", module: name }]);
        }
        if (!Object.hasOwn(light.params, name)) {
          expect(faultsOfSettings({ light: params })).toEqual([
            { _tag: "outside", module: "light", param: name },
          ]);
        }
      }),
    );
  });

  it("are not when nothing would change", async () => {
    await fc.assert(
      fc.property(
        fc.subarray(plugins.map(({ id }) => id)),
        (ids) =>
          faultsOfSettings(Object.fromEntries(ids.map((id) => [id, {}])))[0]
            ?._tag === "empty",
      ),
    );
  });
});
