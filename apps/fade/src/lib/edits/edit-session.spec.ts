import type { PhotoEdits } from "./edits";
import { Effect, Exit, Layer, Option, Scope } from "effect";
import * as AtomRegistry from "effect/reactivity/AtomRegistry";
import { TestClock } from "effect/testing";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { lookOfPhoto } from "../presets/look-of-photo";
import { editPhoto } from "./edit-session";
import { history } from "./edits";
import { activeEditsAtom, editActionAtom } from "./edits-atoms";
import { EditsStore, photoKey } from "./edits-store";

const Delay = 500;
const files = {
  a: new File(["a"], "a.jpg", { lastModified: 1 }),
  b: new File(["b"], "b.jpg", { lastModified: 1 }),
};
type Name = keyof typeof files;

/** Remembers every save, by photo. */
function fakeStore() {
  const saves: Array<readonly [string, PhotoEdits]> = [];
  const layer = Layer.succeed(EditsStore, {
    keys: Effect.sync(() => new Set(saves.map(([key]) => key))),
    remove: () => Effect.void,
    load: (key) =>
      Effect.sync(() => {
        const own = saves.filter(([saved]) => saved === key);
        return Option.fromUndefinedOr(own.at(-1)?.[1]);
      }),
    save: (key, edits) => Effect.sync(() => void saves.push([key, edits])),
  });
  return { saves, layer };
}

function exposureOf({ draft }: PhotoEdits): number {
  const { light: { exposure = 0 } = {} } = lookOfPhoto(draft);
  return exposure;
}

const event = fc.record({
  kind: fc.constantFrom("move", "move", "wait", "hide", "open"),
  ms: fc.integer({ min: 1, max: 900 }),
  photo: fc.constantFrom<Name>("a", "b"),
});

describe("editPhoto", () => {
  it("saves one version per burst: at rest, or when the photo or page goes", async () => {
    await fc.assert(
      fc.property(fc.array(event, { maxLength: 25 }), async (events) => {
        const { saves, layer } = fakeStore();
        const registry = AtomRegistry.make();
        await Effect.gen(function* () {
          const open = Effect.fnUntraced(function* (name: Name) {
            const scope = yield* Scope.make();
            yield* editPhoto(photoKey(files[name]), registry).pipe(
              Scope.provide(scope),
              Effect.forkIn(scope),
            );
            yield* TestClock.adjust(0);
            return { name, close: Scope.close(scope, Exit.void) };
          });

          // The same, said with a clock in hand.
          const expected: Array<[string, number]> = [];
          const values = { a: 0, b: 0 };
          let isWaiting = false;
          let idle = 0;
          let photo = yield* open("a");
          const settle = () => {
            const { name } = photo;
            if (isWaiting) expected.push([photoKey(files[name]), values[name]]);
            isWaiting = false;
          };

          for (const [i, { kind, ms, photo: next }] of events.entries()) {
            switch (kind) {
              case "move": {
                const value = (i + 1) / 100;
                values[photo.name] = value;
                isWaiting = true;
                idle = 0;
                registry.set(editActionAtom, {
                  ...{ _tag: "adjust", module: "light", param: "exposure" },
                  value,
                });
                yield* TestClock.adjust(0);
                break;
              }
              case "wait":
                idle += ms;
                if (idle >= Delay) settle();
                yield* TestClock.adjust(ms);
                break;
              case "hide":
                settle();
                window.dispatchEvent(new Event("pagehide"));
                break;
              default:
                settle();
                yield* photo.close;
                expect(registry.get(activeEditsAtom)).toBeNull();
                photo = yield* open(next);
            }
            expect(
              saves.map(([key, edits]) => [key, exposureOf(edits)]),
            ).toEqual(expected);
            const active = registry.get(activeEditsAtom)!;
            expect(exposureOf(active.edits)).toBe(values[photo.name]);
          }
          yield* photo.close;
        }).pipe(
          Effect.provide([layer, TestClock.layer()]),
          Effect.scoped,
          Effect.runPromise,
        );
        // Every save is a version of its own, on top of those before it.
        for (const name of ["a", "b"] as const) {
          const own = saves.filter(([key]) => key === photoKey(files[name]));
          const last = own.at(-1);
          if (last) expect(history(last[1])).toHaveLength(own.length + 1);
        }
      }),
    );
  });
});
