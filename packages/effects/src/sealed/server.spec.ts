import { anyAddedEffect } from "@shikanime-studio/images/testings/added-effect";
import { Effect } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { anyProblem } from "../testings/answer";
import { EffectProblem } from "./contract";
import { effectIn } from "./server";

const problemOf = (answer: Parameters<typeof effectIn>[0]) =>
  Effect.runSync(Effect.flip(effectIn(answer)));

describe("effectIn", () => {
  it("takes every effect as it is", async () => {
    await fc.assert(
      fc.property(anyAddedEffect, (effect) => {
        const { format: _, ...answer } = effect;
        expect(Effect.runSync(effectIn(answer))).toEqual(effect);
      }),
    );
  });

  it("takes nothing that says something wrong about itself", async () => {
    await fc.assert(
      fc.property(fc.anything(), fc.string(), (declaration, code) => {
        const problem = problemOf({ declaration, code });
        expect(problem).toBeInstanceOf(EffectProblem);
        expect(problem.kind).toBe("shape");
      }),
    );
  });

  it("passes on a problem, but for one that a wrong slider made", async () => {
    await fc.assert(
      fc.property(anyProblem, anyAddedEffect, (problem, { declaration }) => {
        expect(problemOf({ declaration, problem })).toMatchObject(problem);
        const wrong = { ...declaration, sliders: {} };
        expect(problemOf({ declaration: wrong, problem }).kind).toBe(
          problem.kind === "shader" ? "shape" : problem.kind,
        );
      }),
    );
  });
});
