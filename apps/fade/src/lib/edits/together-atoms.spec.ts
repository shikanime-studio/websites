import type { FileItem } from "../photos/fs";
import type { Place } from "../projects/place";
import type { PhotoEdits } from "./edits";
import { Effect, Fiber, Layer, Option, Stream } from "effect";
import * as AtomRegistry from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { lookOfPhoto } from "../presets/look-of-photo";
import { chosenAtom, openPlaceAtom, selectedNameAtom } from "../ui-atoms";
import {
  createEdits,
  GlobalLayerId,
  history,
  setParam,
  systemStamp,
} from "./edits";
import { activeEditsAtom, editActionAtom } from "./edits-atoms";
import { EditsStore } from "./edits-store";
import {
  changeAll,
  lastSharedChangeAtom,
  redoAll,
  settleEdits,
  sharedResultAtom,
  undoAll,
} from "./together-atoms";

const item = (name: string) =>
  ({ name, key: name, isKeyFixed: true, mimeType: "image/jpeg" }) as FileItem;

/** Photos that are chosen together, with the first of them on screen. */
function open(
  count: number,
  broken?: string,
  onSave: (key: string) => void = () => undefined,
) {
  const registry = AtomRegistry.make();
  const stored = new Map<string, PhotoEdits>();
  const names = Array.from({ length: count }, (_, i) => `${i}.jpg`);
  const place = { name: "shoot", kept: "browser", vfs: {} };
  registry.set(openPlaceAtom, place as unknown as Place);
  registry.set(selectedNameAtom, names[0]!);
  registry.set(chosenAtom, new Map(names.map((name) => [name, item(name)])));
  const edits = createEdits(systemStamp);
  registry.set(activeEditsAtom, { key: names[0]!, edits, saved: edits });

  const store = Layer.succeed(EditsStore, {
    savedElsewhere: Stream.empty,
    greet: () => Effect.void,
    keys: Effect.sync(() => new Set(stored.keys())),
    remove: () => Effect.void,
    load: (key) =>
      key === broken
        ? Effect.fail({ _tag: "KeyValueStoreError" } as never)
        : Effect.sync(() => Option.fromUndefinedOr(stored.get(key))),
    save: (key, edits) =>
      Effect.sync(() => {
        stored.set(key, edits);
        onSave(key);
      }).pipe(Effect.andThen(Effect.yieldNow)),
  });
  const editsOf = (name: string) =>
    name === names[0] ? registry.get(activeEditsAtom)!.edits : stored.get(name);
  const exposureOf = (name: string) => {
    const edits = editsOf(name);
    const { light: { exposure } = {} } = lookOfPhoto(edits?.draft ?? []);
    return exposure;
  };
  const adjust = (value: number) =>
    registry.set(editActionAtom, {
      ...{ _tag: "adjust", module: "light", param: "exposure", value },
    });
  const undo = () =>
    Effect.runPromise(undoAll(registry).pipe(Effect.provide(store)));
  const redo = () =>
    Effect.runPromise(redoAll(registry).pipe(Effect.provide(store)));
  return { registry, names, store, editsOf, exposureOf, adjust, undo, redo };
}

describe("editing together", () => {
  it("does again on every photo what was undone", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 2, max: 4 }),
        fc.integer({ min: 1, max: 20 }),
        async (count, value) => {
          const { registry, names, exposureOf, adjust, undo, redo } =
            open(count);
          adjust(value / 10);
          await undo();
          await redo();
          const all = { count, of: count };
          expect(registry.get(sharedResultAtom)).toEqual({
            kind: "redone",
            ...all,
          });
          expect(names.map(exposureOf)).toEqual(names.map(() => value / 10));
          // And back once more, as the same change.
          await undo();
          expect(names.map(exposureOf)).toEqual(names.map(() => undefined));
        },
      ),
    );
  });

  it("gives every photo one version, which one step undoes", async () => {
    const values = fc.array(fc.integer({ min: 1, max: 20 }), {
      minLength: 1,
      maxLength: 6,
    });
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 2, max: 5 }),
        values,
        async (count, drag) => {
          const { registry, names, editsOf, exposureOf, adjust, undo } =
            open(count);
          for (const value of drag) adjust(value / 10);
          // Undoing first hands out what still waits.
          await undo();
          expect(registry.get(sharedResultAtom)).toEqual({
            kind: "undone",
            count,
            of: count,
          });
          for (const name of names) {
            expect(exposureOf(name)).toBeUndefined();
            // What was undone is still in the history.
            expect(editsOf(name)!.versions).toHaveLength(2);
            expect(history(editsOf(name)!)).toHaveLength(2);
          }
          expect(registry.get(lastSharedChangeAtom)).toBeNull();
        },
      ),
    );
  });

  it("leaves a photo that was edited since", async () => {
    const { registry, names, exposureOf, adjust, undo } = open(3);
    adjust(1);
    registry.set(chosenAtom, new Map());
    adjust(2);
    await undo();
    expect(names.map(exposureOf)).toEqual([2, undefined, undefined]);
    expect(registry.get(sharedResultAtom)).toMatchObject({ count: 2, of: 3 });
  });

  it("moves a step that only the photo on screen had, in all of them", async () => {
    await fc.assert(
      fc.asyncProperty(fc.integer({ min: 2, max: 20 }), async (value) => {
        const { registry, names, editsOf, exposureOf, adjust, store } = open(3);
        const chosen = registry.get(chosenAtom);
        registry.set(chosenAtom, new Map());
        registry.set(editActionAtom, { _tag: "addLayer", kind: "whole" });
        adjust(0.1);
        registry.set(chosenAtom, chosen);
        for (const now of [1, value]) adjust(now / 10);
        await Effect.runPromise(
          settleEdits(registry).pipe(Effect.provide(store)),
        );
        for (const name of names) {
          expect(exposureOf(name)).toBe(value / 10);
          expect(editsOf(name)!.draft).toHaveLength(2);
        }
      }),
    );
  });

  it("goes on past a photo that cannot be read", async () => {
    const { registry, exposureOf, adjust, undo } = open(3, "1.jpg");
    const seen: unknown[] = [];
    registry.subscribe(sharedResultAtom, (result) => seen.push(result));
    adjust(1);
    await undo();
    expect(seen[0]).toEqual({ kind: "changed", count: 2, of: 3 });
    expect(exposureOf("2.jpg")).toBeUndefined();
  });

  it("changes all photos or none when it is stopped, and can be undone", async () => {
    const stops = fc.integer({ min: 3, max: 6 }).chain((count) =>
      fc.record({
        count: fc.constant(count),
        at: fc.integer({ min: 1, max: count - 1 }),
      }),
    );
    await fc.assert(
      fc.asyncProperty(stops, async ({ count, at }) => {
        const stop = { now: () => {} };
        const { registry, names, exposureOf, store, undo } = open(
          count,
          undefined,
          (key) => {
            if (key === `${at}.jpg`) stop.now();
          },
        );
        const others = names.slice(1);
        const changing = Effect.runFork(
          changeAll(
            others.map(item),
            (edits) => setParam(edits, GlobalLayerId, "light", "exposure", 1),
            registry,
          ).pipe(Effect.provide(store)),
        );
        stop.now = () => void Effect.runFork(Fiber.interrupt(changing));
        await Effect.runPromise(Fiber.await(changing));
        expect(new Set(others.map(exposureOf))).toEqual(new Set([1]));
        await undo();
        expect(new Set(others.map(exposureOf))).toEqual(new Set([undefined]));
      }),
    );
  });

  it("hands out edits that wait to all photos, also when it is stopped", async () => {
    const stops = fc.integer({ min: 3, max: 6 }).chain((count) =>
      fc.record({
        count: fc.constant(count),
        at: fc.integer({ min: 1, max: count - 1 }),
      }),
    );
    await fc.assert(
      fc.asyncProperty(stops, async ({ count, at }) => {
        const stop = { now: () => {} };
        const { registry, names, exposureOf, adjust, store, undo } = open(
          count,
          undefined,
          (key) => {
            if (key === `${at}.jpg`) stop.now();
          },
        );
        adjust(1);
        const settling = Effect.runFork(
          settleEdits(registry).pipe(Effect.provide(store)),
        );
        stop.now = () => void Effect.runFork(Fiber.interrupt(settling));
        await Effect.runPromise(Fiber.await(settling));
        expect(new Set(names.map(exposureOf))).toEqual(new Set([1]));
        await undo();
        expect(new Set(names.map(exposureOf))).toEqual(new Set([undefined]));
      }),
    );
  });

  it("keeps a crop to the photo on screen", async () => {
    const { registry, editsOf, undo } = open(2);
    registry.set(editActionAtom, { _tag: "crop", patch: { turns: 1 } });
    await undo();
    expect(editsOf("1.jpg")).toBeUndefined();
  });
});
