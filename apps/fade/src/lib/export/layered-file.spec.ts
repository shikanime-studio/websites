import { stepsPacket } from "@shikanime-studio/images";
import { Effect, Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { drawnGraph } from "../edits/edit-graph";
import { globalLayer } from "../edits/edits";
import { anyGraph } from "../edits/graph-fixture";
import { LayeredSchema, namedSteps, openSteps } from "./layered-file";

describe("namedSteps", () => {
  it("keeps the steps and the photo, and names each that is drawn", async () => {
    await fc.assert(
      fc.property(fc.string(), anyGraph, (photo, graph) => {
        const { names, steps } = namedSteps(photo, graph);
        expect(names).toHaveLength(drawnGraph(graph).length);
        const read = Schema.decodeSync(LayeredSchema)(steps);
        expect(read.photo).toBe(photo);
        expect(read.edits.draft).toEqual(graph);
        expect(read.edits.forks).toHaveLength(1);
      }),
    );
  });
});

/** The least that is a TIFF, with these steps. */
function tiffWith(steps: string): Blob {
  const packet = stepsPacket(steps);
  const head = new DataView(new ArrayBuffer(8 + 2 + 12 + 4));
  head.setUint16(0, 0x4d4d);
  head.setUint16(2, 42);
  head.setUint32(4, 8);
  head.setUint16(8, 1);
  head.setUint16(10, 700);
  head.setUint16(12, 1);
  head.setUint32(14, packet.length);
  head.setUint32(18, head.byteLength);
  return new Blob([head, packet]);
}

const failureOf = (steps: string) =>
  Effect.runPromise(
    Effect.match(openSteps(tiffWith(steps)), {
      onFailure: ({ _tag }) => _tag,
      onSuccess: () => "taken",
    }),
  );

describe("openSteps", () => {
  it("gives back the steps of an export, and the photo", async () => {
    await fc.assert(
      fc.asyncProperty(fc.string(), anyGraph, async (photo, graph) => {
        const { steps } = namedSteps(photo, graph);
        const found = await Effect.runPromise(openSteps(tiffWith(steps)));
        expect(found).toEqual({ photo, graph });
      }),
    );
  });

  it("takes nothing that is no steps, or of a newer Fade", async () => {
    await fc.assert(
      fc.asyncProperty(fc.json(), anyGraph, async (json, graph) => {
        expect(await failureOf(json)).toBe("StepsDamaged");
        const { steps } = namedSteps("a.jpg", graph);
        const newer = steps.replace(/"format":\d+/, '"format":9999');
        expect(await failureOf(newer)).toBe("StepsTooNew");
      }),
    );
  });

  it("refuses the same step twice, and steps without an end", async () => {
    await fc.assert(
      fc.asyncProperty(anyGraph, async (graph) => {
        const { steps } = namedSteps("a.jpg", [...graph, ...graph]);
        expect(await failureOf(steps)).toBe("StepsDamaged");
      }),
    );
    const { steps } = namedSteps("a.jpg", [globalLayer]);
    const deep = `${"[".repeat(1e5)}${"]".repeat(1e5)}`;
    expect(
      await failureOf(steps.replace(/"draft":\[/, `"draft":${deep},"x":[`)),
    ).toBe("StepsDamaged");
  });
});
