import type { Graph, Layer, PeopleEdit } from "../edits/edit-graph";
import { PeopleParts } from "@shikanime-studio/images";
import { Equal } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { drawnGraph, drawnPlaceOf } from "../edits/edit-graph";
import { globalLayer } from "../edits/edits";
import { presetStepOf, withPreset } from "../edits/preset-step";
import { peopleKeyOf, peopleLookOf } from "./people-look";

const share = fc.double({ min: 0, max: 1, noNaN: true });
const modules = fc.constantFrom(
  ...[{ light: { exposure: 0.5 } }, { color: { saturation: -0.4 } }],
);
const edit: fc.Arbitrary<PeopleEdit> = fc.record({
  name: fc.constantFrom("Skin", "Lips"),
  modules,
  mask: fc.record({
    kind: fc.constant("people" as const),
    person: fc.constant(null),
    parts: fc.subarray([...PeopleParts], { minLength: 1, maxLength: 2 }),
    inverted: fc.boolean(),
  }),
  opacity: share,
});
const edits = fc.uniqueArray(edit, { maxLength: 4, selector: peopleKeyOf });
const person = fc.option(fc.nat({ max: 3 }));

/** Steps as someone has them who retouched people by hand. */
const stepsOf = (all: readonly PeopleEdit[], who: number | null): Graph => [
  globalLayer,
  ...all.map((one, index): Layer => ({
    ...{ ...globalLayer, ...one, id: `${index}` },
    mask: one.mask.kind === "people" ? { ...one.mask, person: who } : one.mask,
  })),
];
const strong = (graph: Graph, opacity: number): Graph =>
  graph.map((step) =>
    step.id === presetStepOf(graph)?.id ? { ...step, opacity } : step,
  );

describe("what was done to people, as a preset", () => {
  it("is for all of them, whoever it was done to", async () => {
    await fc.assert(
      fc.property(edits, person, (all, who) => {
        expect(peopleLookOf(stepsOf(all, who))).toEqual(all);
      }),
    );
  });

  it("is there once, though it was done to several", async () => {
    await fc.assert(
      fc.property(edits, (all) => {
        const both = [...stepsOf(all, 0), ...stepsOf(all, 1)];
        expect(peopleLookOf(both)).toEqual(all);
      }),
    );
  });

  it("leaves out what was painted, hidden, or needs a picture", () => {
    const mask = { kind: "brush" as const, strokes: [], inverted: false };
    const people = {
      ...{ kind: "people" as const, person: null },
      ...{ parts: ["face" as const], inverted: false },
    };
    const change = { modules: { light: { exposure: 1 } } };
    const step = { ...globalLayer, id: "one", ...change };
    expect(
      peopleLookOf([
        { ...step, mask },
        { ...step, mask: people, visible: false },
        { ...step, mask: people, picture: "a".repeat(64) },
      ]),
    ).toEqual([]);
  });

  it("is drawn as strong as the preset is, and saved again like that", async () => {
    await fc.assert(
      fc.property(edits, share, (people, strength) => {
        const given = withPreset([globalLayer], { modules: {}, people });
        const graph = strong(given, strength);
        const weaker = people.map(({ name: _, ...one }) => ({
          ...one,
          opacity: one.opacity * strength,
        }));
        expect(drawnGraph(graph).slice(2)).toEqual(weaker);
        expect(peopleLookOf(graph).map(({ opacity }) => opacity)).toEqual(
          weaker.map(({ opacity }) => opacity),
        );
      }),
    );
  });

  it("leaves the steps after it where they are drawn", async () => {
    await fc.assert(
      fc.property(edits, edits, (people, own) => {
        const graph = withPreset(stepsOf(own, null), { modules: {}, people });
        const drawn = drawnGraph(graph);
        own.forEach(({ mask, modules }, index) => {
          const { [drawnPlaceOf(graph, `${index}`)]: step } = drawn;
          expect(
            Equal.equals(step, { mask, modules, opacity: own[index]!.opacity }),
          ).toBe(true);
        });
      }),
    );
  });
});
