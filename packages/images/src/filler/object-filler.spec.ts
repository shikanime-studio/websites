import type { Scene } from "../engine/fill/fill-fixture";
import { BrowserWorkerRunner } from "@effect/platform-browser";
import { Effect, Fiber, Layer, Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { scenes } from "../engine/fill/fill-fixture";
import { findFill } from "../engine/fill/find-fill";
import { connectPorts } from "../worker/port-fixture";
import { FillFailed, NothingAround } from "./contract";
import { ObjectFiller } from "./object-filler";
import { fillerLayer } from "./server";

type Kind = "covered" | "nothing" | "broken";

/** A bitmap that can be closed once, and is then of no use. */
const bitmapOf = ({ picture: { width, height } }: Scene) => {
  const state = { isOpen: true };
  const close = () => {
    expect(state.isOpen).toBe(true);
    state.isOpen = false;
  };
  return { bitmap: { width, height, close }, state };
};

describe("objectFiller", { timeout: 60_000 }, () => {
  it("answers with what covers the hole, or why nothing does", async () => {
    const kinds = fc.constantFrom<Kind[]>("covered", "nothing", "broken");
    const asked = fc.array(fc.record({ scene: scenes, kind: kinds }), {
      ...{ minLength: 1, maxLength: 3 },
    });
    await fc.assert(
      fc.asyncProperty(asked, async (list) => {
        const { page, worker, moved } = connectPorts();
        const jobs = list.map((one) => ({ ...one, ...bitmapOf(one.scene) }));
        const server = fillerLayer(
          BrowserWorkerRunner.layerMessagePort(worker),
          (bitmap) => {
            const job = jobs.find((one) => one.bitmap === bitmap)!;
            if (job.kind === "broken") throw new Error("no memory");
            return job.scene.picture;
          },
        );
        const workers: Array<Fiber.Fiber<never, unknown>> = [];
        const spawn = () => {
          workers.push(Effect.runFork(Layer.launch(server)));
          return page;
        };
        await Effect.gen(function* () {
          const filler = yield* ObjectFiller;
          for (const { bitmap, state, scene, kind } of jobs) {
            const marks =
              kind === "nothing"
                ? new Uint8Array(scene.marks.length).fill(2)
                : scene.marks;
            const answer = yield* Effect.result(filler.fill(bitmap, marks));
            expect(answer).toEqual(
              {
                covered: Result.succeed(findFill(scene.picture, scene.marks)),
                nothing: Result.fail(new NothingAround()),
                broken: Result.fail(
                  new FillFailed({ message: "Error: no memory" }),
                ),
              }[kind],
            );
            expect(state.isOpen).toBe(false);
          }
        }).pipe(Effect.provide(ObjectFiller.layer(spawn)), Effect.runPromise);
        await Effect.runPromise(Fiber.interruptAll(workers));
        expect(workers).toHaveLength(1);
        expect(moved).toEqual(jobs.map(({ bitmap }) => bitmap));
      }),
      { numRuns: 5 },
    );
  });
});
