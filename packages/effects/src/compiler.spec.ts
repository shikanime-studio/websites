import { anyAddedEffect } from "@shikanime-studio/images/effect-fixture";
import { Effect, Exit } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  compileEffect,
  EffectProblem,
  MostSource,
  readAnswer,
} from "./compiler";
import { ProblemKinds } from "./sealed/answer";

const problemOf = (answer: unknown) =>
  Effect.runSync(Effect.flip(readAnswer(answer)));

describe("readAnswer", () => {
  it("takes every effect as it is", async () => {
    await fc.assert(
      fc.property(anyAddedEffect, (effect) => {
        const { declaration, code } = effect;
        const read = Effect.runSync(readAnswer({ declaration, code }));
        expect(read).toEqual(effect);
      }),
    );
  });

  it("takes nothing else, whatever the worker sends", async () => {
    await fc.assert(
      fc.property(fc.anything(), (answer) => {
        const exit = Effect.runSyncExit(readAnswer(answer));
        expect(Exit.isFailure(exit)).toBe(true);
        expect(problemOf(answer)).toBeInstanceOf(EffectProblem);
      }),
    );
  });

  it("passes on a problem, but for one that a wrong slider made", async () => {
    const problem = fc.record({
      kind: fc.constantFrom(...ProblemKinds),
      ...{ message: fc.string(), line: fc.nat(), column: fc.nat() },
    });
    await fc.assert(
      fc.property(problem, anyAddedEffect, (problem, { declaration }) => {
        expect(problemOf({ declaration, problem })).toMatchObject(problem);
        const wrong = { ...declaration, params: {} };
        expect(problemOf({ declaration: wrong, problem }).kind).toBe(
          problem.kind === "shader" ? "shape" : problem.kind,
        );
      }),
    );
  });
});

describe("compileEffect", () => {
  it("does not even start on a text without end", async () => {
    const long = " ".repeat(MostSource + 1);
    const problem = await Effect.runPromise(Effect.flip(compileEffect(long)));
    expect(problem.kind).toBe("shape");
  });
});
