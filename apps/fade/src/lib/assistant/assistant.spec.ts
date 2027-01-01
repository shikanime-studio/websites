// @vitest-environment node
import type { Reply } from "@shikanime-studio/mcp";
import type * as AtomRegistry from "effect/reactivity/AtomRegistry";
import type { Step } from "../edits/edit-graph";
import type { PhotoEdits } from "../edits/edits";
import { Effect, Layer, Option, Stream } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { registryWithTools } from "../../testings/assistant";
import { memoryPlace } from "../../testings/place";
import { globalLayer } from "../edits/edits";
import { activeEditsAtom } from "../edits/edits-atoms";
import { EditsStore } from "../edits/edits-store";
import { openPlaceAtom } from "../ui-atoms";
import { answerAssistant, outlineOf, tonesOf } from "./assistant";

/** Enough of a JPEG to be told by its first bytes. */
const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0]);

const folderWith = (names: readonly string[]) =>
  memoryPlace(names.map((name) => [name, jpeg]));

const saves: PhotoEdits[] = [];
const store = Layer.succeed(EditsStore, {
  savedElsewhere: Stream.empty,
  greet: () => Effect.void,
  keys: Effect.succeed(new Set<string>()),
  remove: () => Effect.void,
  load: () => Effect.succeed(Option.none()),
  save: (_, edits) => Effect.sync(() => void saves.push(edits)),
});

const ask = (
  registry: AtomRegistry.AtomRegistry,
  tool: string,
  input: unknown,
  canEdit = false,
): Promise<Reply> =>
  answerAssistant({ tool, input, by: "Tester" }, registry, canEdit).pipe(
    Effect.provide(store),
    Effect.runPromise,
  );

describe("answerAssistant", () => {
  it("answers anything it is asked, and changes no edits", async () => {
    const registry = registryWithTools();
    registry.set(openPlaceAtom, await folderWith(["a.jpg"]));
    const input = fc.oneof(
      fc.jsonValue(),
      fc.record({
        photo: fc.constantFrom("a.jpg", "b.jpg"),
        version: fc.string(),
      }),
    );
    // Those that draw or read a photo need the worker: see the e2e test.
    const tool = fc.constantFrom(
      ...["list_photos", "list_modules", "show_photo", ""],
      ...["edit_photo", "copy_edits", "restore_version", "fork_photo"],
      "export_photos",
    );
    await fc.assert(
      fc.asyncProperty(tool, input, async (name, given) => {
        const reply = await ask(registry, name, given);
        expect(["answer", "failure"]).toContain(reply._tag);
        expect(registry.get(activeEditsAtom)).toBeNull();
        expect(saves).toEqual([]);
      }),
    );
  });

  it("lists every photo once, in pages of any size", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uniqueArray(fc.integer({ min: 0, max: 99 }), { maxLength: 12 }),
        fc.integer({ min: 1, max: 5 }),
        async (numbers, limit) => {
          const names = numbers.map((number) => `p${number}.jpg`);
          const registry = registryWithTools();
          registry.set(openPlaceAtom, await folderWith(names));
          const listed: string[] = [];
          for (let offset = 0; offset <= names.length; offset += limit) {
            const reply = await ask(registry, "list_photos", { offset, limit });
            if (reply._tag !== "answer") throw new Error(reply.message);
            const { total, photos } = reply.value as {
              total: number;
              photos: Array<{ name: string }>;
            };
            expect(total).toBe(names.length);
            listed.push(...photos.map(({ name }) => name));
          }
          expect([...listed].sort()).toEqual([...names].sort());
        },
      ),
      { numRuns: 20 },
    );
  });

  it("says what the user has to do when no folder is open", async () => {
    const registry = registryWithTools();
    const inputs = {
      list_photos: {},
      ...{ get_photo: { photo: "a.jpg" }, view_photo: { photo: "a.jpg" } },
      ...{
        show_photo: { photo: "a.jpg" },
        export_photos: { photos: ["a.jpg"] },
      },
    };
    for (const [tool, input] of Object.entries(inputs)) {
      const reply = await ask(registry, tool, input, true);
      expect(reply).toMatchObject({
        _tag: "failure",
        message: expect.stringContaining("open one in Fade"),
      });
    }
  });
});

describe("what an assistant is told of a photo", () => {
  it("counts strokes and spots instead of spelling them out", () => {
    const stroke = {
      erase: false,
      size: 0.1,
      softness: 0,
      points: [0, 0, 1, 1],
    };
    const outline = outlineOf({
      ...globalLayer,
      mask: { kind: "brush", strokes: [stroke, stroke], inverted: false },
      spots: [{ x: 0, y: 0, fromX: 1, fromY: 1, size: 0.1, clone: false }],
      reshape: [{ kind: "push", size: 0.1, strength: 1, points: [0, 0, 1, 1] }],
    });
    expect(outline).toMatchObject({ mask: { strokes: 2 }, healedSpots: 1 });
    expect(outline).not.toHaveProperty("spots");
    expect(outline).toMatchObject({ reshapeStrokes: 1 });
    expect(outline).not.toHaveProperty("reshape");
  });

  it("keeps every step of a graph, whatever the splits in it", async () => {
    const layer = fc.constant<Step>(globalLayer);
    const { step } = fc.letrec<{ step: Step }>((tie) => ({
      step: fc.oneof(
        { maxDepth: 3 },
        layer,
        fc
          .array(fc.array(tie("step"), { maxLength: 2 }), {
            minLength: 2,
            maxLength: 3,
          })
          .map((branches): Step => ({
            id: "split",
            name: "Split",
            visible: true,
            opacity: 1,
            blend: "mix",
            branches: branches.map((steps, i) => ({ id: `${i}`, steps })),
          })),
      ),
    }));
    // None of these has strokes or spots, so nothing is to be left out.
    await fc.assert(
      fc.property(step, (given) => {
        expect(outlineOf(given)).toEqual(given);
      }),
    );
  });

  it("shares all pixels out over the tones", async () => {
    const pixel = fc.tuple(fc.nat(255), fc.nat(255), fc.nat(255), fc.nat(255));
    await fc.assert(
      fc.property(fc.array(pixel, { minLength: 1 }), (pixels) => {
        const tones = tonesOf(new Uint8ClampedArray(pixels.flat()));
        const sum = Object.values(tones).reduce((all, share) => all + share, 0);
        expect(sum).toBeCloseTo(1, 1);
      }),
    );
    expect(tonesOf(new Uint8ClampedArray([255, 255, 255, 255])).white).toBe(1);
  });
});
