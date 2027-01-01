import type { AddedSkill } from "./skills";
import { Skill } from "@shikanime-studio/harness";
import { Effect, Exit, Option, Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { nameFor, readSkill, skillFrom, withSkill } from "./skills";

const words = fc.stringMatching(/^\S[^\n]{0,20}\S$/);
const title = fc.oneof(words, fc.constantFrom("コスプレ", "Été à Kyoto", "—"));
const written = fc.record({
  title,
  description: words,
  instructions: words,
});
const isSkill = Schema.is(Skill.Skill);
const limits = { longestSkill: 100, largestSkillFile: 500, mostSkills: 3 };

const skillOf = (name: string, instructions = "Do it."): AddedSkill => ({
  ...{ name, title: name, description: "When asked", instructions },
});

describe("a skill that someone adds", () => {
  it("has a name for the model, whatever script it was written in", async () => {
    await fc.assert(
      fc.property(fc.array(written, { maxLength: 6 }), (all) => {
        const taken: string[] = [];
        for (const one of all) {
          const skill = Option.getOrThrow(skillFrom(one, { taken }));
          expect(isSkill(skill)).toBe(true);
          expect(skill.title).toBe(one.title.trim());
          expect(taken).not.toContain(skill.name);
          taken.push(skill.name);
        }
      }),
    );
    expect(nameFor("Été à Kyoto", [])).toBe("ete-a-kyoto");
  });

  it("keeps its name when it is changed", async () => {
    await fc.assert(
      fc.property(written, written, (before, after) => {
        const { name } = Option.getOrThrow(skillFrom(before, { taken: [] }));
        const changed = skillFrom(after, { name, taken: [name] });
        expect(Option.getOrThrow(changed)).toMatchObject({
          ...{ name, title: after.title.trim() },
        });
      }),
    );
  });

  it("takes the place of one with its name, and there are never too many", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.constantFrom("a", "b", "c", "d", "e")),
        async (names) => {
          let skills: ReadonlyArray<AddedSkill> = [];
          for (const name of names) {
            const isNew = !skills.some((one) => one.name === name);
            const exit = await Effect.runPromiseExit(
              withSkill(skills, skillOf(name), limits),
            );
            const isFull = isNew && skills.length === limits.mostSkills;
            expect(Exit.isFailure(exit)).toBe(isFull);
            if (Exit.isSuccess(exit)) skills = exit.value;
          }
          expect(new Set(skills.map((one) => one.name)).size).toBe(
            skills.length,
          );
        },
      ),
    );
  });

  it("can't be too long, nor any other file", async () => {
    const reasonOf = (effect: ReturnType<typeof readSkill>) =>
      Effect.runPromise(Effect.flip(effect)).then(({ reason }) => reason);
    const long = skillOf("long", "x".repeat(101));
    const tooLong = withSkill([], long, limits);
    expect((await Effect.runPromise(Effect.flip(tooLong))).reason).toBe(
      "tooLong",
    );
    const huge = new Blob(["x".repeat(20_000)]);
    expect(await reasonOf(readSkill(huge, limits))).toBe("tooLong");
    expect(await reasonOf(readSkill(new Blob(["Hello"]), limits))).toBe(
      "unreadable",
    );
  });
});
