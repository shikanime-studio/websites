import { Effect, Exit, Option } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as Skill from "./skill";

const word = fc.stringMatching(/^[a-z0-9]{1,10}$/);
const name = fc
  .array(word, { minLength: 1, maxLength: 4 })
  .map((words) => words.join("-"));
const line = fc.stringMatching(/^[A-Z][a-z:',"é ]{0,40}[a-z.]$/);
const skill = fc.record<Skill.Skill>({
  name,
  description: line,
  instructions: fc
    .array(line, { minLength: 1, maxLength: 4 })
    .map((lines) => lines.join("\n\n")),
});
const skills = fc.uniqueArray(skill, {
  selector: (one) => one.name,
  maxLength: 5,
});

/** The ways to write a line of text in the head of a file. */
const ways = {
  plain: (text: string) => text,
  single: (text: string) => `'${text.replaceAll("'", "''")}'`,
  double: (text: string) => `"${text.replaceAll('"', '\\"')}"`,
  below: (text: string) => `>-\n  ${text}`,
  prettier: (text: string) => `\n  ${text.replace(/(?<=\S) (?=\S)/, "\n  ")}`,
};

describe("a skill", () => {
  it("is read from a file, however its description is written", async () => {
    await fc.assert(
      fc.property(
        skill,
        fc.constantFrom(...Object.values(ways)),
        fc.constantFrom("\n", "\r\n"),
        (one, written, end) => {
          const text = [
            "---",
            `name: ${one.name}`,
            `description: ${written(one.description)}`,
            "license: MIT",
            "---",
            "",
            one.instructions,
            "",
          ].join("\n");
          const read = Skill.read(text.replaceAll("\n", end));
          expect(read).toEqual(
            Option.some({
              ...one,
              instructions: one.instructions.replaceAll("\n", end),
            }),
          );
        },
      ),
    );
  });

  it("is never read from what isn't one", async () => {
    await fc.assert(
      fc.property(skill, (one) => {
        const { description, instructions } = one;
        const files = [
          instructions,
          `---\nname: ${one.name}\n---\n${instructions}`,
          `---\nname: Two Words\ndescription: ${description}\n---\n${instructions}`,
          `---\nname: ${one.name}\ndescription: ${description}\n---\n`,
        ];
        for (const file of files) {
          expect(Skill.read(file)).toEqual(Option.none());
        }
      }),
    );
  });

  it("is told by its name and description, and read when it is asked for", async () => {
    await fc.assert(
      fc.asyncProperty(skills, name, async (all, other) => {
        const told = Skill.told(all);
        const { run } = Skill.tool(all);
        for (const one of all) {
          expect(told).toContain(`- ${one.name}: ${one.description}`);
          expect(await Effect.runPromise(run({ name: one.name }))).toBe(
            one.instructions,
          );
        }
        if (all.length === 0) expect(told).toBe("");
        if (all.some((one) => one.name === other)) return;
        const exit = await Effect.runPromiseExit(run({ name: other }));
        expect(Exit.isFailure(exit)).toBe(true);
      }),
    );
  });
});
