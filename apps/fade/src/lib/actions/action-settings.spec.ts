import type { Graph } from "../edits/edit-graph";
import { ActionRequestSchema } from "@shikanime-studio/effects";
import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createEdits, globalLayer, systemStamp } from "../edits/edits";
import { replay } from "../edits/together";
import { plugins } from "../plugins/plugins";
import { commandsFor, movesFor, settingsOf } from "./action-settings";

/** Settings of any sliders there are, within their bounds. */
const settings = fc
  .array(
    fc.constantFrom(...plugins).chain((plugin) =>
      fc
        .constantFrom(...Object.entries(plugin.params))
        .chain(([param, { min, max }]) =>
          fc.record({
            id: fc.constant(plugin.id),
            param: fc.constant(param),
            value: fc.double({ min, max, noNaN: true }).map((one) => one + 0),
          }),
        ),
    ),
    { maxLength: 8 },
  )
  .map((all) => {
    const made: Record<string, Record<string, number>> = {};
    for (const { id, param, value } of all) {
      made[id] = { ...made[id], [param]: value };
    }
    return made;
  });

const graph = settings.map((modules): Graph => [{ ...globalLayer, modules }]);
const editsOf = (draft: Graph) => ({ ...createEdits(systemStamp), draft });

describe("what an action is told and asks for", () => {
  it("is every slider but those of the crop, the lens and a fill", async () => {
    await fc.assert(
      fc.property(graph, (draft) => {
        const told = settingsOf(draft, plugins);
        const request = { photos: [{ settings: told }], sliders: {} };
        expect(
          Schema.decodeUnknownSync(ActionRequestSchema)(request, {
            onExcessProperty: "error",
          }),
        ).toEqual(request);
        for (const { id, kind, params } of plugins) {
          const isTold = !["frame", "lens", "patch"].includes(kind);
          expect(Object.keys(told[id] ?? {})).toEqual(
            isTold ? Object.keys(params) : [],
          );
        }
      }),
    );
  });

  it("is done by the same edits as with the sliders", async () => {
    await fc.assert(
      fc.property(graph, graph, (draft, other) => {
        const asked = settingsOf(other, plugins);
        const commands = commandsFor(movesFor(asked, draft, plugins));
        const after = replay(editsOf(draft), commands, systemStamp);
        expect(settingsOf(after.draft, plugins)).toEqual(asked);
        // Nothing is left to do then, and no version is made of nothing.
        expect(movesFor(asked, after.draft, plugins)).toEqual([]);
      }),
    );
  });

  it("never goes past a bound, or to a slider that there is not", async () => {
    const anything = fc.dictionary(
      fc.oneof(fc.string(), fc.constantFrom(...plugins.map(({ id }) => id))),
      fc.dictionary(
        fc.oneof(fc.string(), fc.constantFrom("exposure", "left", "vibrance")),
        fc.double({ noNaN: true, noDefaultInfinity: true }),
      ),
    );
    await fc.assert(
      fc.property(graph, anything, (draft, asked) => {
        for (const move of movesFor(asked, draft, plugins)) {
          const plugin = plugins.find(({ id }) => id === move.module);
          expect(["frame", "lens", "patch"]).not.toContain(plugin?.kind);
          const spec = plugin?.params[move.param];
          expect(move.value).toBeGreaterThanOrEqual(spec!.min);
          expect(move.value).toBeLessThanOrEqual(spec!.max);
        }
      }),
    );
  });
});
