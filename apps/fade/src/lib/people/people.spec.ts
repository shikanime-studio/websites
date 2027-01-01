import type { Graph } from "@shikanime-studio/images";
import { isActive } from "@shikanime-studio/images";
import { PeopleParts } from "@shikanime-studio/images/people";
import {
  anyOutlines,
  anyPeople,
} from "@shikanime-studio/images/testings/people";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { drawnGraph } from "../edits/edit-graph";
import {
  addLayer,
  createEdits,
  maskKindOf,
  NewLayerKinds,
  systemStamp,
} from "../edits/edits";
import { plugins } from "../plugins/plugins";
import {
  handsOf,
  usesBodies,
  usesHands,
  usesPeople,
  withHands,
  withKnown,
} from "./people";

describe("usesPeople", () => {
  it("is so when any overlay is for people, however deep it is", async () => {
    const kinds = fc.array(fc.constantFrom(...NewLayerKinds), { maxLength: 4 });
    await fc.assert(
      fc.property(kinds, fc.nat({ max: 3 }), (list, depth) => {
        const { draft } = list.reduce(
          (edits, kind) => addLayer(edits, kind, systemStamp),
          createEdits(systemStamp),
        );
        let graph: Graph = drawnGraph(draft);
        for (let i = 0; i < depth; i++) {
          const branches = [[], graph];
          graph = [{ branches, blend: "mix", opacity: 1 }];
        }
        expect(usesPeople(graph)).toBe(
          list.some(
            // A lamp falls on people, though its step is for the whole photo.
            (kind) => maskKindOf(kind) === "people" || kind === "relight",
          ),
        );
      }),
    );
  });

  it("is so when a module looks at people, whatever the mask", async () => {
    const amounts = fc.double({ min: -1, max: 1, noNaN: true });
    await fc.assert(
      fc.property(fc.constantFrom(...plugins), amounts, (plugin, amount) => {
        const [param] = Object.keys(plugin.params);
        const modules = { [plugin.id]: { [param!]: amount } };
        const isChanged = isActive(plugin, modules);
        const graph: Graph = [{ modules, mask: { kind: "all" }, opacity: 1 }];
        const isShape = plugin.kind === "shape";
        const looks = plugin.kind === "pass" && plugin.looksAtPeople === true;
        expect(usesPeople(graph)).toBe((isShape || looks) && isChanged);
        // Their model is not downloaded for anything else.
        const isOfBodies = isShape && plugin.of === "bodies";
        expect(usesBodies(graph)).toBe(isOfBodies && isChanged);
      }),
    );
  });
});

describe("usesHands", () => {
  it("is so when a step is for a part of them, and for nothing else", async () => {
    const parts = fc.uniqueArray(fc.constantFrom(...PeopleParts));
    await fc.assert(
      fc.property(fc.array(parts, { maxLength: 3 }), (steps) => {
        const graph: Graph = steps.map((some) => ({
          ...{ modules: {}, opacity: 1 },
          mask: { kind: "people", person: null, inverted: false, parts: some },
        }));
        const wanted = steps.flat();
        expect(usesHands(graph)).toBe(
          wanted.includes("hands") || wanted.includes("nails"),
        );
      }),
    );
  });
});

describe("withKnown", () => {
  const people = anyPeople.map((found) => ({
    ...withHands(found, []),
    bodies: [],
  }));

  it("ends with all that was found, in whichever order", async () => {
    await fc.assert(
      fc.property(people, anyPeople, anyOutlines(1), (found, some, lines) => {
        const hands = handsOf({ outlines: lines });
        const more = [
          { ...found, bodies: some.bodies },
          withHands(found, hands),
          found,
        ];
        for (const order of [more, [...more].reverse()]) {
          const known = order.reduce(withKnown, null);
          expect(known).toEqual({
            ...withHands(found, hands),
            bodies: some.bodies,
          });
        }
      }),
    );
  });

  it("forgets who was found before someone else was", async () => {
    await fc.assert(
      fc.property(anyPeople, anyPeople, (before, found) => {
        expect(withKnown(before, found)).toBe(found);
        expect(withKnown(before, null)).toBeNull();
      }),
    );
  });
});
