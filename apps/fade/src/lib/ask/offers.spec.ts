import { Effect, Exit } from "effect";
import { make } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { PAGE_POLICY } from "../config";
import { makeTools } from "./make-tools";
import { decided, exchangeAtom, offersAtom, openOffer } from "./offers";
import { addedSkillsAtom } from "./skills";

const words = fc.stringMatching(/^[A-Z][a-z]{3,9}( [a-z]{3,9}){0,3}$/);
const written = fc.record({
  ...{ title: words, description: words, instructions: words, said: words },
});
const state = fc.constantFrom("kept" as const, "dropped" as const);

const makeSkill = async (input: unknown) => {
  const registry = make();
  registry.set(exchangeAtom, "this ask");
  const tools = await Effect.runPromise(makeTools(registry));
  const tool = tools.find(({ name }) => name === "make_skill");
  const exit = await Effect.runPromiseExit(tool?.run(input) ?? Effect.void);
  return { registry, exit, offers: registry.get(offersAtom) };
};

describe("what the assistant makes", () => {
  it("is only offered, and says who made it", async () => {
    await fc.assert(
      fc.asyncProperty(written, async (input) => {
        const { registry, offers } = await makeSkill(input);
        expect(offers).toMatchObject([
          {
            ...{ exchange: "this ask", said: input.said, state: "open" },
            offered: { skill: { title: input.title, madeBy: "assistant" } },
          },
        ]);
        expect(registry.get(addedSkillsAtom)).toEqual([]);
      }),
      { numRuns: 20 },
    );
  });

  it("is refused when it can't be kept", async () => {
    const { longestSkill } = PAGE_POLICY.ask;
    await fc.assert(
      fc.asyncProperty(
        written,
        fc.constantFrom("", "a".repeat(longestSkill + 1)),
        async (input, instructions) => {
          const { exit, offers } = await makeSkill({ ...input, instructions });
          expect(Exit.isFailure(exit)).toBe(true);
          expect(offers).toEqual([]);
        },
      ),
      { numRuns: 10 },
    );
  });

  it("is decided once", async () => {
    await fc.assert(
      fc.asyncProperty(written, state, state, async (input, first, then) => {
        const { offers } = await makeSkill(input);
        const id = offers[0]?.id ?? "";
        const once = decided(offers, id, first);
        expect(once[0]?.state).toBe(first);
        expect(decided(once, id, then)).toEqual(once);
        expect(openOffer(once, id)).toBeUndefined();
      }),
      { numRuns: 10 },
    );
  });
});
