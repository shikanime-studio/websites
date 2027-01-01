// @vitest-environment node
import type { FileItem } from "./fs";
import { Effect } from "effect";
import * as AtomRegistry from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { distancesOf, inTurn, nearbyAtom } from "./nearby-atoms";

const filesOf = (count: number) =>
  Array.from(
    { length: count },
    (_, i) => ({ id: `${i}`, name: `${i}.jpg` }) as unknown as FileItem,
  );

const view = fc
  .tuple(fc.integer({ min: 1, max: 60 }), fc.nat(), fc.nat(9), fc.nat(8))
  .map(([count, start, length, beside]) => {
    const first = start % count;
    return { files: filesOf(count), first, last: first + length, beside };
  });

describe("distancesOf", () => {
  it("has what is on screen first, and nothing that is far", async () => {
    await fc.assert(
      fc.property(view, ({ files, first, last, beside }) => {
        const distances = distancesOf({ files, first, last, beside });
        for (const [i, { id }] of files.entries()) {
          const steps = i < first ? first - i : Math.max(0, i - last);
          expect(distances.get(id)).toBe(steps > beside ? undefined : steps);
        }
      }),
    );
  });
});

/** Lets everything that can go on do so. */
const rest = () => new Promise<void>((done) => setTimeout(done));

describe("inTurn", () => {
  it("loads only what a list has near the screen, wherever it goes", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(view, { maxLength: 4 }), async (views) => {
        const registry = AtomRegistry.make();
        const files = filesOf(60);
        const loaded = new Set<string>();
        const all = Effect.forEach(
          files,
          (item) =>
            inTurn(item, registry)(Effect.sync(() => loaded.add(item.id))),
          { concurrency: "unbounded", discard: true },
        );
        const stop = Effect.runCallback(all);
        const near = new Set<string>();
        for (const { files: _, ...where } of views) {
          const nearby = { files, ...where };
          for (const id of distancesOf(nearby).keys()) near.add(id);
          registry.set(nearbyAtom, { list: "row", nearby });
          await rest();
          expect(loaded).toEqual(near);
        }
        stop();
        registry.set(nearbyAtom, { list: "row", nearby: null });
        await rest();
        expect(loaded).toEqual(near);
      }),
    );
  });

  it("reads files while others wait to be drawn, one at a time", async () => {
    await fc.assert(
      fc.asyncProperty(fc.integer({ min: 2, max: 20 }), async (count) => {
        const registry = AtomRegistry.make();
        const files = filesOf(count);
        const nearby = { files, first: 0, last: count - 1, beside: 0 };
        registry.set(nearbyAtom, { list: "grid", nearby });
        const [begun, read] = [new Set<string>(), new Set<string>()];
        const drawing = files.map((item) =>
          inTurn(
            item,
            registry,
            "draw",
          )(
            Effect.andThen(
              Effect.sync(() => begun.add(item.id)),
              Effect.never,
            ),
          ),
        );
        const stopDrawing = Effect.runCallback(
          Effect.all(drawing, { concurrency: "unbounded", discard: true }),
        );
        const stopReading = Effect.runCallback(
          Effect.forEach(
            files,
            (item) =>
              inTurn(item, registry)(Effect.sync(() => read.add(item.id))),
            { concurrency: "unbounded", discard: true },
          ),
        );
        await rest();
        expect([...begun]).toEqual(["0"]);
        expect(read.size).toBe(count);
        stopReading();
        stopDrawing();
        await rest();
      }),
    );
  });
});
