import type { PhotoEdits } from "./edits";
import { Effect, Exit, Layer, Option, Queue, Scope, Stream } from "effect";
import * as AtomRegistry from "effect/reactivity/AtomRegistry";
import { TestClock } from "effect/testing";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { lookOfPhoto } from "../presets/look-of-photo";
import { editPhoto } from "./edit-session";
import { commit, history, isSaved, setParam, systemStamp } from "./edits";
import { activeEditsAtom, editActionAtom } from "./edits-atoms";
import { EditsStore, photoKey } from "./edits-store";

const Delay = 500;
const Pause = 180_000;
const files = {
  a: new File(["a"], "a.jpg", { lastModified: 1 }),
  b: new File(["b"], "b.jpg", { lastModified: 1 }),
};
type Name = keyof typeof files;

/** Remembers every save, by photo. The `told` come from another window. */
function fakeStore(told: Stream.Stream<string> = Stream.empty) {
  const saves: Array<readonly [string, PhotoEdits]> = [];
  const layer = Layer.succeed(EditsStore, {
    savedElsewhere: told,
    greet: () => Effect.void,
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

const Modules = {
  light: "exposure",
  color: "saturation",
} as const;
type Module = keyof typeof Modules;

const event = fc.record({
  kind: fc.constantFrom("move", "move", "wait", "hide", "open"),
  // Long ones are longer than edits are left before they are a version.
  ms: fc.oneof(
    fc.integer({ min: 1, max: 900 }),
    fc.integer({ min: 100_000, max: 250_000 }),
  ),
  photo: fc.constantFrom<Name>("a", "b"),
  module: fc.constantFrom<Module>("light", "color"),
});

/** What the slider of this tool is at. */
const lastValue = ({ draft }: PhotoEdits, module: Module | null) =>
  module === null ? undefined : lookOfPhoto(draft)[module]?.[Modules[module]];

describe("editPhoto", () => {
  it("keeps edits once they rest, and makes versions of them by tool, pause and photo", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(event, { maxLength: 25 }), async (events) => {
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
          const count = { a: 1, b: 1 };
          const values = { a: 0, b: 0 };
          let idle = 0;
          let isKept = true;
          let isVersion = true;
          let last: Module | null = null;
          let photo = yield* open("a");
          const toVersion = () => {
            if (!isVersion) count[photo.name]++;
            isVersion = true;
            isKept = true;
          };

          for (const [i, now] of events.entries()) {
            switch (now.kind) {
              case "move": {
                const { module } = now;
                // Another tool, after the last one came to rest.
                if (isKept && last !== null && last !== module) toVersion();
                last = module;
                const value = (i + 1) / 100;
                values[photo.name] = value;
                isVersion = false;
                isKept = false;
                idle = 0;
                registry.set(editActionAtom, {
                  ...{ _tag: "adjust", module, param: Modules[module] },
                  value,
                });
                yield* TestClock.adjust(0);
                break;
              }
              case "wait": {
                const before = idle;
                yield* TestClock.adjust(now.ms);
                idle += now.ms;
                if (before < Delay && idle >= Delay) isKept = true;
                // Keeping them is the last that happened to them.
                if (idle >= Delay + Pause) toVersion();
                break;
              }
              case "hide":
                toVersion();
                window.dispatchEvent(new Event("pagehide"));
                break;
              default:
                toVersion();
                last = null;
                yield* photo.close;
                expect(registry.get(activeEditsAtom)).toBeNull();
                photo = yield* open(now.photo);
            }
            const { edits, saved } = registry.get(activeEditsAtom)!;
            expect(edits.versions).toHaveLength(count[photo.name]);
            expect(isSaved(edits)).toBe(isVersion);
            expect(edits === saved).toBe(isKept);
            // Whatever rested is in the store, version or not.
            const stored = [...saves]
              .reverse()
              .find(([key]) => key === photoKey(files[photo.name]));
            if (isKept && stored) expect(stored[1]).toBe(edits);
            expect(lastValue(edits, last) ?? values[photo.name]).toBe(
              values[photo.name],
            );
          }
          yield* photo.close;
        }).pipe(
          Effect.provide([layer, TestClock.layer()]),
          Effect.scoped,
          Effect.runPromise,
        );
      }),
    );
  });

  it("goes on from what another window saves of the photo", async () => {
    const params = fc.uniqueArray(
      fc.constantFrom("exposure", "contrast", "shadows", "whites"),
      { minLength: 1 },
    );
    await fc.assert(
      fc.property(params, fc.boolean(), async (params, isFirst) => {
        const key = photoKey(files.a);
        await Effect.gen(function* () {
          const told = yield* Queue.unbounded<string>();
          const { saves, layer } = fakeStore(Stream.fromQueue(told));
          const registry = AtomRegistry.make();
          const adjust = (param: string) =>
            registry.set(editActionAtom, {
              ...{ _tag: "adjust", module: "light", param },
              value: 0.5,
            });
          yield* editPhoto(key, registry).pipe(
            Effect.provide(layer),
            Effect.forkScoped,
          );
          yield* TestClock.adjust(0);
          // It says that it is there, so that each rest is a version.
          yield* Queue.offer(told, key);
          yield* TestClock.adjust(0);
          for (const [i, param] of params.entries()) {
            if ((i % 2 === 0) === isFirst) {
              adjust(param);
              yield* TestClock.adjust(Delay);
              continue;
            }
            const { saved } = registry.get(activeEditsAtom)!;
            const theirs = setParam(saved, "global", "light", param, 0.5);
            saves.push([key, commit(theirs, systemStamp)]);
            const count = saves.length;
            yield* Queue.offer(told, key);
            yield* TestClock.adjust(Delay);
            // It is kept already.
            expect(saves).toHaveLength(count);
          }
          const { edits } = registry.get(activeEditsAtom)!;
          const { light = {} } = lookOfPhoto(edits.draft);
          expect(Object.keys(light)).toEqual(expect.arrayContaining(params));
          expect(history(edits)).toHaveLength(params.length + 1);
        }).pipe(
          Effect.provide(TestClock.layer()),
          Effect.scoped,
          Effect.runPromise,
        );
      }),
    );
  });
});
