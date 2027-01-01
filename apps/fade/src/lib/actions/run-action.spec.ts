import type { PhotoEdits } from "../edits/edits";
import type { FileItem } from "../photos/fs";
import { Effect, Layer, Option, Stream } from "effect";
import { KeyValueStoreError } from "effect/persistence/KeyValueStore";
import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { EditsStore } from "../edits/edits-store";
import { sharedResultAtom } from "../edits/together-atoms";
import { lookOfPhoto } from "../presets/look-of-photo";
import { carryOut, planAction } from "./run-action";

const photoOf = (key: string): FileItem => ({
  ...{ id: key, key, isKeyFixed: true, name: `${key}.jpg`, size: 0 },
  ...{ modifiedAt: 0, sidecars: [], mimeType: "image/jpeg" },
  read: Effect.die("Its edits are asked for, and never the photo"),
});

const brighter = {
  id: "brighter",
  declaration: { id: "brighter", label: "Brighter" },
  source: `import { EditAction } from "fade";
export default EditAction.make({
  id: "brighter",
  label: "Brighter",
  run: ({ photos }) => photos.map(() => ({ light: { exposure: 1 } })),
});`,
};

/** Keeps the edits of all photos but the broken ones. */
function storeWithout(broken: readonly string[]) {
  const saved = new Map<string, PhotoEdits>();
  const full = new KeyValueStoreError({ message: "Full", method: "set" });
  const layer = Layer.succeed(EditsStore, {
    savedElsewhere: Stream.empty,
    greet: () => Effect.void,
    keys: Effect.sync(() => new Set(saved.keys())),
    remove: () => Effect.void,
    load: (key) => Effect.sync(() => Option.fromUndefinedOr(saved.get(key))),
    save: (key, edits) =>
      broken.includes(key)
        ? Effect.fail(full)
        : Effect.sync(() => void saved.set(key, edits)),
  });
  return { layer, saved };
}

const planned = (keys: readonly string[], registry = makeRegistry()) =>
  planAction({ action: brighter, files: keys.map(photoOf) }, registry);

describe("planning an action", () => {
  it("tells what would change, and changes nothing", async () => {
    const some = fc.uniqueArray(fc.uuid(), { minLength: 1, maxLength: 6 });
    await fc.assert(
      fc.asyncProperty(some, async (keys) => {
        const { layer, saved } = storeWithout([]);
        const plan = await Effect.runPromise(
          planned(keys).pipe(Effect.provide(layer)),
        );
        expect(plan.map(({ key }) => key)).toEqual(keys);
        for (const { moves, before, after } of plan) {
          const move = { module: "light", param: "exposure", value: 1 };
          expect(moves).toEqual([move]);
          const brightened = { light: { exposure: 1 } };
          expect(lookOfPhoto(before)).not.toMatchObject(brightened);
          expect(lookOfPhoto(after)).toMatchObject(brightened);
        }
        expect(saved.size).toBe(0);
      }),
      { numRuns: 10 },
    );
  });
});

describe("carrying out an action", () => {
  it("changes every photo that can be saved, and counts the others", async () => {
    const cases = fc
      .uniqueArray(fc.uuid(), { minLength: 2, maxLength: 6 })
      .chain((keys) =>
        fc.record({ keys: fc.constant(keys), broken: fc.subarray(keys) }),
      );
    await fc.assert(
      fc.asyncProperty(cases, async ({ keys, broken }) => {
        const registry = makeRegistry();
        const { layer, saved } = storeWithout(broken);
        const { failed } = await Effect.runPromise(
          planned(keys, registry).pipe(
            Effect.flatMap((plan) => carryOut(plan, registry)),
            Effect.provide(layer),
          ),
        );
        expect(failed).toBe(broken.length);
        expect(new Set(saved.keys())).toEqual(
          new Set(keys.filter((key) => !broken.includes(key))),
        );
        for (const { draft } of saved.values()) {
          const { light: { exposure } = {} } = lookOfPhoto(draft);
          expect(exposure).toBe(1);
        }
        expect(registry.get(sharedResultAtom)).toEqual({
          ...{ kind: "changed", count: saved.size, of: keys.length },
        });
        registry.dispose();
      }),
      { numRuns: 10 },
    );
  });
});
