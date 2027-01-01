import type { Graph } from "@shikanime-studio/images";
import {
  backdrop,
  PictureIdSchema,
  toRenderPlugin,
} from "@shikanime-studio/images";
import { Effect, Record, Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { plugins } from "../plugins/plugins";
import { pictureIdOf, picturesIn } from "./pictures";

const strength = { label: "S", default: 0, min: 0, max: 1, step: 0.1 };

const bytes = fc.uint8Array({ maxLength: 40 });
const idOf = (list: Uint8Array) =>
  Effect.runPromise(pictureIdOf(new Blob([new Uint8Array(list)])));

describe("pictureIdOf", () => {
  it("is the same for the same picture alone, and one that edits take", async () => {
    await fc.assert(
      fc.asyncProperty(bytes, bytes, async (a, b) => {
        const [one, other] = await Promise.all([idOf(a), idOf(b)]);
        expect(Schema.is(PictureIdSchema)(one)).toBe(true);
        expect(await idOf(a)).toBe(one);
        expect(one === other).toBe(a.join() === b.join());
      }),
    );
  });
});

describe("picturesIn", () => {
  const overlay = fc.record({
    picture: fc.constantFrom(undefined, "a", "b", "c"),
    fill: fc.constantFrom(0, 0.5, 1),
  });

  it("has each that shows once, however deep it is, and no other", async () => {
    await fc.assert(
      fc.property(
        ...[fc.array(overlay, { maxLength: 5 }), fc.nat(3), fc.boolean()],
        (list, depth, isOn) => {
          let graph: Graph = list.map(({ picture, fill }) => ({
            modules: { [backdrop.id]: { fill } },
            ...{ mask: { kind: "all" }, opacity: 1 },
            ...(picture !== undefined && { picture }),
          }));
          for (let i = 0; i < depth; i++) {
            graph = [{ branches: [[], graph], blend: "mix", opacity: 1 }];
          }
          const on = plugins.filter(({ id }) => isOn || id !== backdrop.id);
          const shown = list.flatMap(({ picture, fill }) =>
            isOn && picture !== undefined && fill > 0 ? [picture] : [],
          );
          const found = picturesIn(graph, on);
          expect([...found].sort()).toEqual([...new Set(shown)].sort());
        },
      ),
    );
  });

  it("has those of an added effect while one of its sliders is moved", async () => {
    const ids = fc.uniqueArray(fc.constantFrom("a", "b", "c"));
    await fc.assert(
      fc.property(ids, fc.boolean(), (pictures, isMoved) => {
        const effect = toRenderPlugin({
          ...{ format: 1, code: "" },
          declaration: {
            ...{ id: "leak", label: "Leak" },
            sliders: { strength },
            pictures: Record.fromEntries(pictures.map((id) => [id, { id }])),
          },
        });
        const graph: Graph = [
          {
            modules: { leak: { strength: isMoved ? 1 : 0 } },
            ...{ mask: { kind: "all" }, opacity: 1 },
          },
        ];
        expect([...picturesIn(graph, [...plugins, effect])].sort()).toEqual(
          isMoved ? [...pictures].sort() : [],
        );
      }),
    );
  });
});
