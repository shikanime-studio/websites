import { Effect, Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { exportEach } from "./export-each";

type Plan = "ok" | "fails" | "stops";

const plans = fc.array(fc.constantFrom<Plan>("ok", "fails", "stops"), {
  maxLength: 8,
});

const run = async (plan: readonly Plan[]) => {
  const tried: number[] = [];
  const progress: Array<{ at: number; of: number }> = [];
  const result = await exportEach(
    [...plan.keys()],
    (index) =>
      Effect.suspend(() => {
        tried.push(index);
        const outcome = plan[index];
        return outcome === "ok" || outcome === undefined
          ? Effect.succeed(`${index}.jpg`)
          : Effect.fail(outcome);
      }),
    {
      stops: (error) => error === "stops",
      onProgress: (at) => void progress.push(at),
    },
  ).pipe(Effect.result, Effect.runPromise);
  return { result, tried, progress };
};

describe("exportEach", () => {
  it("tries each once, in order, until one stops them all", async () => {
    await fc.assert(
      fc.asyncProperty(plans, async (plan) => {
        const { result, tried, progress } = await run(plan);
        const alone = plan.length === 1 && plan[0] !== "ok";
        const stop = plan.indexOf("stops");
        const last = stop < 0 ? plan.length : stop + 1;
        expect(tried).toEqual([...plan.keys()].slice(0, last));
        expect(progress).toEqual(
          tried.map((index) => ({ at: index + 1, of: plan.length })),
        );
        expect(Result.isFailure(result)).toBe(alone || stop >= 0);
      }),
    );
  });

  it("counts every photo once, as saved or as failed", async () => {
    const several = fc.array(fc.constantFrom<Plan>("ok", "fails"), {
      minLength: 2,
      maxLength: 8,
    });
    await fc.assert(
      fc.asyncProperty(several, async (plan) => {
        const { result } = await run(plan);
        const saved = [...plan.keys()].filter((index) => plan[index] === "ok");
        expect(Result.getOrThrow(result)).toEqual({
          saved: saved.map((index) => `${index}.jpg`),
          failed: plan.length - saved.length,
        });
      }),
    );
  });
});
