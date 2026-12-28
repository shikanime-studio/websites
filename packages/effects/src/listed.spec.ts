import type { About } from "./listed";
import { EffectDeclarationSchema } from "@shikanime-studio/images";
import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { MostSource } from "./compiler";
import { listedEffects, listEffects } from "./listed";
import { compile } from "./sealed/compile";

const abouts = import.meta.glob("../listed/*/*");

describe("listedEffects", () => {
  it("has every folder there is", () => {
    const folders = new Set(
      Object.keys(abouts).map((path) => path.split("/").at(-2)),
    );
    expect(listedEffects.map(({ id }) => id)).toEqual([...folders].sort());
  });

  it.each(listedEffects)("$id can be drawn, and is what it says", (listed) => {
    expect(listed.source.length).toBeLessThanOrEqual(MostSource);
    const answer = compile(listed.source);
    expect(answer).not.toHaveProperty("problem");
    const { id, label } = Schema.decodeUnknownSync(EffectDeclarationSchema)(
      answer.declaration,
    );
    expect(id).toBe(listed.id);
    expect(label).toBe(listed.name);
  });
});

describe("listEffects", () => {
  const id = fc.stringMatching(/^[a-z][a-zA-Z0-9]{0,8}$/);
  const line = fc.string({ minLength: 1, maxLength: 60 });
  const about: fc.Arbitrary<About> = fc.record({
    ...{ name: line, author: line },
    about: fc.record(
      { en: line, fr: line, ja: line },
      { requiredKeys: ["en"] },
    ),
  });
  const fileOf = (id: string, name: string) => `../listed/${id}/${name}`;

  it("puts the files of each folder together, in one order", async () => {
    const folders = fc.uniqueArray(
      fc.record({ id, about, source: fc.string() }),
      { selector: (folder) => folder.id },
    );
    await fc.assert(
      fc.property(folders, (all) => {
        const listed = listEffects(
          Object.fromEntries(
            all.map(({ id, about }) => [fileOf(id, "about.json"), about]),
          ),
          Object.fromEntries(
            all.map(({ id, source }) => [fileOf(id, "effect.ts"), source]),
          ),
        );
        const sorted = [...all].sort((a, b) => (a.id < b.id ? -1 : 1));
        expect(listed).toEqual(
          sorted.map(({ id, about, source }) => ({ id, source, ...about })),
        );
      }),
    );
  });

  it("leaves out a folder that says nothing of use, or has no effect", async () => {
    await fc.assert(
      fc.property(id, fc.anything(), about, (id, anything, about) => {
        const path = fileOf(id, "about.json");
        const sources = { [fileOf(id, "effect.ts")]: "" };
        expect(listEffects({ [path]: anything }, sources)).toEqual([]);
        expect(listEffects({ [path]: about }, {})).toEqual([]);
      }),
    );
  });
});
