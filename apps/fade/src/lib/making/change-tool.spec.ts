import type { AddedEffect } from "@shikanime-studio/images";
import type { Trouble } from "../effects/own-effects";
import type { Made } from "./change-tool";
import { ProblemKinds } from "@shikanime-studio/effects";
import { anyAddedEffect } from "@shikanime-studio/images/testings/added-effect";
import { Effect, Exit } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { changeTool } from "./change-tool";

interface Case {
  readonly before: string;
  readonly other?: string;
  readonly input: unknown;
  readonly answer: Effect.Effect<AddedEffect, Trouble>;
}

/** What it says to the model, and what it made. */
const change = ({ before, other, input, answer }: Case) => {
  const all: Made[] = [];
  const exit = Effect.runSyncExit(
    changeTool({
      ...{ source: before, other, tidy: (code: string) => code },
      make: () => answer,
      onMade: (made) => Effect.sync(() => void all.push(made)),
    }).pipe(Effect.flatMap(({ run }) => run(input))),
  );
  return { all, isDone: Exit.isSuccess(exit), said: String(exit) };
};

const code = fc.stringMatching(/^[a-z ]{1,20}$/);
const twoCodes = fc.tuple(code, code).filter(([a, b]) => a !== b);

describe("the tool that changes an effect", () => {
  it("gives what works, also out of a fence", async () => {
    await fc.assert(
      fc.property(
        ...[twoCodes, anyAddedEffect, fc.string(), fc.boolean()],
        ([before, now], effect, said, isFenced) => {
          const { all, isDone } = change({
            ...{ before, answer: Effect.succeed(effect) },
            input: { code: isFenced ? `\`\`\`ts\n${now}\n\`\`\`` : now, said },
          });
          expect(isDone).toBe(true);
          expect(all).toEqual([{ source: now, effect, said, shown: {} }]);
        },
      ),
    );
  });

  it("tells the model what is wrong, and where", async () => {
    const trouble = fc.record({
      kind: fc.constantFrom<Trouble["kind"]>(...ProblemKinds, "refused"),
      message: fc.stringMatching(/^[a-z]{5,20}$/),
      line: fc.nat(),
    });
    await fc.assert(
      fc.property(twoCodes, trouble, ([before, now], wrong) => {
        const { all, isDone, said } = change({
          ...{ before, answer: Effect.fail(wrong) },
          input: { code: now, said: "" },
        });
        expect(isDone).toBe(false);
        expect(all).toEqual([]);
        expect(said).toContain(wrong.message);
        expect(said).toContain(`line ${wrong.line}`);
      }),
    );
  });

  it("takes neither the same code nor the name of the other effect", async () => {
    await fc.assert(
      fc.property(twoCodes, anyAddedEffect, ([before, now], effect) => {
        const answer = Effect.succeed(effect);
        const same = { before, answer, input: { code: before, said: "" } };
        expect(change(same).isDone).toBe(false);
        const { label } = effect.declaration;
        const input = { code: now, said: "" };
        const taken = change({ before, answer, input, other: label });
        expect(taken.isDone).toBe(false);
        expect(taken.all).toEqual([]);
      }),
    );
  });

  it("refuses whatever is no change", async () => {
    await fc.assert(
      fc.property(fc.anything(), anyAddedEffect, (input, effect) => {
        const answer = Effect.succeed(effect);
        expect(change({ before: "", answer, input }).all).toEqual([]);
      }),
    );
  });
});
