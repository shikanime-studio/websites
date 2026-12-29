import type { DraftCommand } from "./edit-commands";
import { Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { run } from "./edit-commands";
import { placesIn } from "./edit-graph";
import { createEdits, GlobalLayerId, systemStamp } from "./edits";
import { isForAll, replay, withIds } from "./together";

const value = fc.integer({ min: -10, max: 10 }).map((n) => n / 10);
const command = fc.oneof(
  fc.record({
    ...{ _tag: fc.constant("adjust" as const) },
    ...{ layer: fc.constant(GlobalLayerId), module: fc.constant("light") },
    ...{ param: fc.constantFrom("exposure", "contrast"), value },
  }),
  fc.record({
    _tag: fc.constant("addLayer" as const),
    kind: fc.constantFrom("linear" as const, "radial" as const),
  }),
  fc.record({ _tag: fc.constant("addSplit" as const) }),
);

/** Commands as the panel runs them, each new step known by an id. */
const commands = fc
  .array(command, { maxLength: 8 })
  .map((list) => list.map((one) => withIds(one, systemStamp) as DraftCommand));

describe("replay", () => {
  it("makes the same of a photo without edits", async () => {
    await fc.assert(
      fc.property(commands, (list) => {
        const start = createEdits(systemStamp);
        const direct = list.reduce(
          (edits, one) => Result.getOrThrow(run(edits, one, systemStamp)),
          start,
        );
        const other = replay(createEdits(systemStamp), list, systemStamp);
        expect(other.draft).toEqual(direct.draft);
      }),
    );
  });

  it("passes over what a photo does not have, and does the rest", async () => {
    await fc.assert(
      fc.property(commands, fc.uuid(), fc.nat(8), (list, missing, at) => {
        const lost: DraftCommand = {
          ...{ _tag: "adjust", layer: missing, module: "light" },
          ...{ param: "exposure", value: 1 },
        };
        const edits = createEdits(systemStamp);
        expect(
          replay(
            edits,
            [...list.slice(0, at), lost, ...list.slice(at)],
            systemStamp,
          ).draft,
        ).toEqual(replay(edits, list, systemStamp).draft);
      }),
    );
  });

  it("puts a new step last where the one before it is missing", async () => {
    await fc.assert(
      fc.property(fc.uuid(), fc.uuid(), (after, id) => {
        const edits = replay(
          createEdits(systemStamp),
          [{ _tag: "addLayer", kind: "radial", id, after }],
          systemStamp,
        );
        expect(placesIn(edits.draft)).toEqual([GlobalLayerId, id]);
      }),
    );
  });
});

describe("isForAll", () => {
  it("leaves the crop, healed spots, bends and history to one photo", () => {
    const adjust = (module: string, param: string) => ({
      ...{ _tag: "adjust" as const, layer: GlobalLayerId },
      ...{ module, param, value: 0 },
    });
    expect(isForAll({ _tag: "crop", patch: { turns: 1 } })).toBe(false);
    expect(isForAll(adjust("crop", "turns"))).toBe(false);
    expect(isForAll({ _tag: "heal", spots: [] })).toBe(false);
    expect(isForAll({ _tag: "reshape", strokes: [] })).toBe(false);
    expect(isForAll({ _tag: "commit" })).toBe(false);
    expect(isForAll(adjust("light", "exposure"))).toBe(true);
  });
});
