import type { PhotoEdits } from "./edits";
import { Effect, Layer, Option, Stream } from "effect";
import * as AtomRegistry from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { defaultPasteOptions } from "./copied";
import { pasteOn } from "./copied-atoms";
import {
  createEdits,
  globalLayer,
  globalLayerOf,
  history,
  systemStamp,
} from "./edits";
import { activeEditsAtom } from "./edits-atoms";
import { EditsStore, photoKey } from "./edits-store";

const file = new File(["a"], "a.jpg", { lastModified: 1 });
const key = photoKey(file);
const copied = [{ ...globalLayer, modules: { light: { exposure: 1 } } }];
const lightOf = (edits: PhotoEdits | undefined) => {
  const { light } = edits ? globalLayerOf(edits.draft).modules : {};
  return light;
};

describe("pasteOn", () => {
  it("reaches the photo wherever it is, also when it opens meanwhile", async () => {
    const moments = ["before", "loading", "saving", "never"] as const;
    await fc.assert(
      fc.property(
        ...[fc.constantFrom(...moments), fc.boolean()],
        async (opens, wasEdited) => {
          const registry = AtomRegistry.make();
          const before = createEdits(systemStamp);
          let stored = wasEdited ? before : undefined;
          /** What a session does: show what is stored by then. */
          const open = () => {
            const edits = stored ?? before;
            registry.set(activeEditsAtom, { key, edits, saved: edits });
          };
          const store = Layer.succeed(EditsStore, {
            savedElsewhere: Stream.empty,
            greet: () => Effect.void,
            keys: Effect.succeed(new Set<string>()),
            remove: () => Effect.void,
            load: () =>
              Effect.sync(() => {
                const loaded = Option.fromUndefinedOr(stored);
                if (opens === "loading") open();
                return loaded;
              }),
            save: (_, edits) =>
              Effect.sync(() => {
                if (opens === "saving") open();
                stored = edits;
              }),
          });
          if (opens === "before") open();
          await pasteOn(key, copied, defaultPasteOptions, registry).pipe(
            Effect.provide(store),
            Effect.runPromise,
          );
          const active = registry.get(activeEditsAtom);
          const edits = opens === "never" ? stored : active?.edits;
          expect(lightOf(edits)).toEqual({ exposure: 1 });
          expect(history(edits!)).toHaveLength(2);
          if (opens === "never") expect(active).toBeNull();
        },
      ),
    );
  });
});
