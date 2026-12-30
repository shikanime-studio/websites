import { Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { moduleToolId } from "../assistant/module-tools";
import { run } from "../edits/edit-commands";
import { createEdits } from "../edits/edits";
import { plugins } from "../plugins/plugins";
import { askable, situationOf } from "./ask-words";

/** A slider that a model may move, and somewhere on it but where it starts. */
const moved = fc.constantFrom(...askable(plugins)).chain((module) =>
  fc
    .constantFrom(...Object.entries(module.params))
    .chain(([param, { min, max, step, default: start }]) =>
      fc
        .integer({ min: 0, max: Math.floor((max - min) / step) })
        .map((at) => Number((min + at * step).toFixed(3)))
        .filter((value) => value !== start)
        .map((value) => ({ module, param, value })),
    ),
);

describe("what a model is told of the photo", () => {
  it("has each slider that was moved, whatever step it is in", () =>
    fc.assert(
      fc.property(moved, ({ module, param, value }) => {
        const stamp = { id: () => "step", now: () => 0 };
        const edits = Result.getOrThrow(
          run(
            createEdits(stamp),
            {
              ...{ _tag: "adjust", layer: "global", module: module.id },
              ...{ param, value },
            },
            stamp,
          ),
        );
        expect(situationOf(edits, plugins)).toBe(
          `The sliders that were moved are at ${moduleToolId(module)}: ${param} ${value + 0}.`,
        );
      }),
    ));

  it("says so when none was", () => {
    const edits = createEdits({ id: () => "version", now: () => 0 });
    expect(situationOf(edits, plugins)).toBe(
      "All sliders are where they do nothing.",
    );
  });
});
