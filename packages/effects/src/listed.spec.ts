import type { About, ListedAction, ListedEffect, ListedPlugin } from "./listed";
import { EffectDeclarationSchema } from "@shikanime-studio/images";
import { Effect, Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { MostSource } from "./limits";
import { listedPlugins, listPlugins } from "./listed";
import { compile } from "./sealed/compile";
import { actionIn } from "./sealed/server";
import { LookTags } from "./tags";

const files = import.meta.glob("../listed/*/*");
const listedEffects = listedPlugins.filter(
  (listed): listed is ListedEffect => listed._tag === "effect",
);
const listedActions = listedPlugins.filter(
  (listed): listed is ListedAction => listed._tag === "action",
);

describe("listedPlugins", () => {
  it("has every folder there is", () => {
    const folders = new Set(
      Object.keys(files).map((path) => path.split("/").at(-2)),
    );
    expect(listedPlugins.map(({ id }) => id)).toEqual([...folders].sort());
  });

  it.each(listedEffects)("$id can be drawn, and is what it says", (listed) => {
    expect(listed.source.length).toBeLessThanOrEqual(MostSource);
    const answer = compile(listed.source);
    expect(answer).not.toHaveProperty("problem");
    const { id, label, sliders } = Schema.decodeUnknownSync(
      EffectDeclarationSchema,
    )(answer.declaration);
    expect(id).toBe(listed.id);
    expect(label).toBe(listed.name);
    // Its picture shows what it does.
    const shown = Object.entries(listed.shown ?? {});
    expect(shown).not.toEqual([]);
    for (const [name, value] of shown) {
      const slider = sliders[name];
      expect(value).toBeGreaterThanOrEqual(slider!.min);
      expect(value).toBeLessThanOrEqual(slider!.max);
      expect(value).not.toBe(slider!.default);
    }
  });

  it.each(listedActions)("$id can start, and is what it says", (listed) => {
    expect(listed.source.length).toBeLessThanOrEqual(MostSource);
    const { id, label, sliders } = Effect.runSync(actionIn(listed.source));
    expect(id).toBe(listed.id);
    expect(label).toBe(listed.name);
    // Fade has no place for them yet, and would start it at their defaults.
    expect(sliders).toBeUndefined();
  });
});

/** What a guide in each language says of an effect, and the names in it. */
const labelsOf = ({ source }: ListedEffect): readonly string[] =>
  Object.values(
    Schema.decodeUnknownSync(EffectDeclarationSchema)(
      compile(source).declaration,
    ).sliders,
  ).map(({ label }) => label);

describe("the guides of listedPlugins", () => {
  it.each(listedPlugins)("$id has one in every language", ({ guide }) => {
    expect(Object.keys(guide ?? {}).sort()).toEqual(["en", "fr", "ja"]);
  });

  it.each(listedEffects)("that of $id tells of all its sliders", (listed) => {
    const labels = labelsOf(listed);
    for (const guide of Object.values(listed.guide ?? {})) {
      expect(labels.filter((label) => !guide.includes(label))).toEqual([]);
    }
  });
});

describe("listPlugins", () => {
  const id = fc.stringMatching(/^[a-z][a-zA-Z0-9]{0,8}$/);
  const line = fc.string({ minLength: 1, maxLength: 60 });
  const paragraphs = fc
    .array(line, { minLength: 1, maxLength: 3 })
    .map((lines) => lines.join("\n").trim())
    .filter((text) => text.length > 0);
  const number = fc.double({ noNaN: true, noDefaultInfinity: true });
  const about: fc.Arbitrary<About> = fc.record(
    {
      ...{ name: line, author: line },
      tags: fc.shuffledSubarray([...LookTags], { minLength: 1 }),
      about: fc.record(
        { en: line, fr: line, ja: line },
        { requiredKeys: ["en"] },
      ),
      guide: fc.record(
        { en: paragraphs, fr: paragraphs, ja: paragraphs },
        { requiredKeys: ["en"] },
      ),
      shown: fc.dictionary(id, number),
    },
    { requiredKeys: ["name", "author", "tags", "about"] },
  );
  const does = fc.oneof(
    fc.record({ _tag: fc.constant("action" as const), source: fc.string() }),
    fc.record({ _tag: fc.constant("effect" as const), source: fc.string() }),
    fc.record({
      _tag: fc.constant("preset" as const),
      modules: fc.dictionary(id, fc.dictionary(id, number)),
    }),
  );
  const listed = fc
    .tuple(id, about, does)
    .map(([id, about, does]) => ({ id, about, does }));
  const fileOf = (id: string, name: string) => `../listed/${id}/${name}`;

  it("puts the files of each folder together, in one order", async () => {
    const folders = fc.uniqueArray(listed, {
      selector: (folder) => folder.id,
    });
    await fc.assert(
      fc.property(folders, (all) => {
        const abouts = all.map(({ id, about }) => [
          fileOf(id, "about.json"),
          about,
        ]);
        const actions = all.flatMap(({ id, does }) =>
          does._tag === "action"
            ? [[fileOf(id, "action.ts"), does.source]]
            : [],
        );
        const effects = all.flatMap(({ id, does }) =>
          does._tag === "effect"
            ? [[fileOf(id, "effect.ts"), does.source]]
            : [],
        );
        const presets = all.flatMap(({ id, does }) =>
          does._tag === "preset"
            ? [[fileOf(id, "preset.json"), does.modules]]
            : [],
        );
        const expected = [...all]
          .sort((a, b) => (a.id < b.id ? -1 : 1))
          .map(({ id, about, does }): ListedPlugin => ({
            ...{ id, ...about, ...does },
          }));
        expect(
          listPlugins({
            abouts: Object.fromEntries(abouts),
            actions: Object.fromEntries(actions),
            effects: Object.fromEntries(effects),
            presets: Object.fromEntries(presets),
          }),
        ).toEqual(expected);
      }),
    );
  });

  it("leaves out a folder that says nothing of use, or does nothing", async () => {
    const noSettings = fc
      .anything()
      .filter((value) => typeof value !== "object" || value === null);
    await fc.assert(
      fc.property(id, noSettings, about, (id, anything, about) => {
        const path = fileOf(id, "about.json");
        const effects = { [fileOf(id, "effect.ts")]: "" };
        const presets = { [fileOf(id, "preset.json")]: anything };
        const abouts = { [path]: about };
        const no = {};
        expect(
          listPlugins({
            ...{ abouts: { [path]: anything }, effects },
            ...{ actions: no, presets: no },
          }),
        ).toEqual([]);
        expect(
          listPlugins({ abouts, actions: no, effects: no, presets: no }),
        ).toEqual([]);
        expect(
          listPlugins({ abouts, actions: no, effects: no, presets }),
        ).toEqual([]);
      }),
    );
  });
});
