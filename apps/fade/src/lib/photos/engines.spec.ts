import type { Engine, Engines } from "./engines";
import { crop } from "@shikanime-studio/images";
import { PhotoEngine } from "@shikanime-studio/images/worker";
import { Effect, Layer } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { keepAlive, runtime } from "effect/reactivity/Atom";
import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { afterEach, describe, expect, it } from "vitest";
import { addedAtom, engineAtom } from "../plugins/plugin-atoms";
import { switchPluginAtom } from "../plugins/switch-atoms";
import { ownEnginesAtom, workerEngine } from "./engines";

afterEach(() => localStorage.clear());

/** Notes when it starts and ends. None draws anything here. */
const noting = (order: number, did: string[]): Engine => ({
  ...{ id: String(order), order },
  layer: Layer.effectContext(
    Effect.acquireRelease(
      Effect.sync(() => did.push(`start ${String(order)}`)),
      () => Effect.sync(() => did.push(`end ${String(order)}`)),
    ).pipe(Effect.andThen(Effect.never)),
  ),
});

const orders = fc.uniqueArray(fc.nat(100), { minLength: 1, maxLength: 4 });

const enginesOf = (all: readonly number[], did: string[]): Engines => {
  const [first = 0, ...rest] = all;
  return [noting(first, did), ...rest.map((order) => noting(order, did))];
};

describe("engineAtom", () => {
  it("is the first engine, at once and once the plugins run", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(orders, { minLength: 1 }), async (turns) => {
        const registry = makeRegistry();
        const stop = registry.mount(engineAtom);
        for (const all of turns) {
          registry.set(ownEnginesAtom, enginesOf(all, []));
          const first = Math.min(...all);
          expect(registry.get(engineAtom).order).toBe(first);
          await expect
            .poll(
              () =>
                AsyncResult.getOrElse(registry.get(addedAtom), () => null)
                  ?.engines[0]?.order,
              { interval: 1 },
            )
            .toBe(first);
          expect(registry.get(engineAtom).order).toBe(first);
        }
        stop();
        registry.dispose();
      }),
      { numRuns: 30 },
    );
  });

  it("stays the same while other modules are switched", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(fc.boolean()), async (turns) => {
        localStorage.clear();
        const registry = makeRegistry();
        const seen = new Set<Engine>();
        const stop = registry.subscribe(
          engineAtom,
          (engine) => seen.add(engine),
          { immediate: true },
        );
        for (const isOn of turns) {
          registry.set(switchPluginAtom, { id: crop.id, isOn });
          await Promise.resolve();
        }
        expect([...seen]).toEqual([workerEngine]);
        stop();
        registry.dispose();
      }),
      { numRuns: 30 },
    );
  });

  it("ends the old engine when another takes its place", async () => {
    const did: string[] = [];
    const registry = makeRegistry();
    registry.set(ownEnginesAtom, [noting(1, did)]);
    const drawing = keepAlive(runtime((get) => get(engineAtom).layer));
    const stop = registry.mount(
      drawing.atom(Effect.flatMap(PhotoEngine, () => Effect.void)),
    );
    await expect.poll(() => did).toEqual(["start 1"]);
    registry.set(ownEnginesAtom, [noting(2, did)]);
    await expect
      .poll(() => [...did].sort())
      .toEqual(["end 1", "start 1", "start 2"]);
    stop();
    registry.dispose();
  });
});
