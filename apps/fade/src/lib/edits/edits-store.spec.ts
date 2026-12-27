import type { PhotoEdits } from "./edits";
import { Effect, Layer, Option } from "effect";
import * as KeyValueStore from "effect/persistence/KeyValueStore";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createEdits, setParam, systemStamp } from "./edits";
import { EditsStore } from "./edits-store";

const base = createEdits(systemStamp);
const lit = (exposure: number): PhotoEdits =>
  setParam(base, "global", "light", "exposure", exposure);

/** Storage that outlives a page, as a browser's does. */
function disk() {
  const notes = new Map<string, string>();
  /** `slow`: the database never answers a write. `full`: no notes are taken. */
  const state = { slow: false, full: false };
  const storeIn = (
    entries: Map<string, string>,
    beforeSet: (
      key: string,
    ) => Effect.Effect<void, KeyValueStore.KeyValueStoreError>,
  ) =>
    Layer.succeed(
      KeyValueStore.KeyValueStore,
      KeyValueStore.makeStringOnly({
        get: (key) => Effect.sync(() => entries.get(key)),
        set: (key, value) =>
          Effect.andThen(
            Effect.suspend(() => beforeSet(key)),
            Effect.sync(() => void entries.set(key, value)),
          ),
        remove: (key) => Effect.sync(() => void entries.delete(key)),
        clear: Effect.sync(() => entries.clear()),
        size: Effect.sync(() => entries.size),
        keys: Effect.sync(() => [...entries.keys()]),
      }),
    );
  const isFull = (key: string) =>
    new KeyValueStore.KeyValueStoreError({
      ...{ method: "set", key, message: "Full" },
    });
  const layer = EditsStore.layerFrom(
    storeIn(new Map(), () => (state.slow ? Effect.never : Effect.void)),
    storeIn(notes, (key) =>
      state.full ? Effect.fail(isFull(key)) : Effect.void,
    ),
  );
  /** A page of its own, as each visit has. */
  const visit = <A, E>(
    use: (store: EditsStore["Service"]) => Effect.Effect<A, E>,
  ) =>
    EditsStore.pipe(
      Effect.flatMap(use),
      Effect.provide(layer),
      Effect.runPromise,
    );
  return { visit, notes, state };
}

const step = fc.record({
  kind: fc.constantFrom("save", "close", "full", "remove"),
  photo: fc.constantFrom("a", "b"),
  value: fc.integer({ min: 1, max: 9 }),
});

describe("editsStore", () => {
  it("has the last save of each photo, even one the page closed on", async () => {
    await fc.assert(
      fc.property(fc.array(step, { maxLength: 15 }), async (steps) => {
        const { visit, notes, state } = disk();
        const last = new Map<string, PhotoEdits>();
        for (const { kind, photo, value } of steps) {
          const edits = lit(value / 10);
          if (kind === "full") {
            state.full = !state.full;
          } else if (kind === "remove") {
            await visit(({ remove }) => remove(photo));
            last.delete(photo);
          } else if (kind === "save") {
            await visit(({ save }) => save(photo, edits));
            last.set(photo, edits);
          } else if (!state.full) {
            // The page is gone before the database has answered once.
            state.slow = true;
            await visit((store) =>
              Effect.sync(() => {
                Effect.runFork(store.save(photo, edits)).interruptUnsafe();
              }),
            );
            state.slow = false;
            last.set(photo, edits);
          }
        }
        const keys = await visit((store) => store.keys);
        expect(keys).toEqual(new Set(last.keys()));
        for (const photo of ["a", "b"]) {
          const loaded = await visit(({ load }) => load(photo));
          expect(Option.getOrUndefined(loaded)).toEqual(last.get(photo));
        }
        expect(notes.size).toBe(0);
      }),
    );
  });

  it("keeps the saved edits when the note about newer ones is damaged", async () => {
    await fc.assert(
      fc.property(fc.string(), async (text) => {
        const { visit, notes } = disk();
        await visit(({ save }) => save("a", lit(0.5)));
        notes.set("fade-edits:a", text);
        const loaded = await visit(({ load }) => load("a"));
        expect(Option.getOrThrow(loaded)).toEqual(lit(0.5));
      }),
    );
  });
});
