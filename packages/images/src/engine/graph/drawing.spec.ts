import type { PassPlugin, RenderPlugin } from "../plugin";
import type { Painter } from "./drawing";
import type { Graph } from "./graph";
import type { MemoryLimits } from "./memory";
import type { Overlay } from "./overlay";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { anyGraph } from "../../testings/graph";
import { defineColorPlugin, definePassPlugin } from "../plugin";
import { createDrawing } from "./drawing";
import { overlaysOf } from "./graph";
import {
  createIdentities,
  createMemory,
  createNames,
  noMemory,
} from "./memory";
import { planSteps } from "./plan";

const params = {
  amount: { label: "Amount", default: 0, min: 0, max: 9, step: 1 },
};
const base = { label: "Module", params };
const create: PassPlugin["create"] = () => () => undefined;
const plugins: readonly RenderPlugin[] = [
  defineColorPlugin({ ...base, id: "tint", apply: (color) => color }),
  definePassPlugin({ ...base, id: "blur", create }),
  definePassPlugin({ ...base, id: "around", looksAtMask: true, create }),
  definePassPlugin({ ...base, id: "among", looksAtPeople: true, create }),
];

/** A texture whose picture is the text of all that was done to make it. */
interface Texture {
  shows: string | null;
}

/** A short name for a picture, which would be a very long text. */
const shortOf = createNames(Infinity);
const textOf = (made: unknown) => String(shortOf(JSON.stringify(made)));

/** Draws in text. It fails if a texture is read that nobody holds any more. */
function createPainter(
  overlays: readonly Overlay[],
  photo: string,
  free: Texture[],
) {
  const work = { count: 0 };
  const taken = new Set<Texture>();
  const read = ({ shows }: Texture) => {
    if (shows === null) throw new Error("Nothing is drawn there");
    return shows;
  };
  const write = (output: Texture, inputs: readonly Texture[], how: unknown) => {
    expect(inputs).not.toContain(output);
    // What was drawn is never drawn over.
    expect(output.shows).toBeNull();
    work.count++;
    output.shows = textOf([inputs.map(read), how]);
  };
  const whereOf = (index: number) => {
    const { mask, opacity } = overlays[index]!;
    return [mask, opacity];
  };
  const isAll = (index: number) => {
    const { mask, opacity } = overlays[index]!;
    return mask.kind === "all" && opacity === 1;
  };
  const painter: Painter<Texture> = {
    take: () => {
      const texture = free.pop() ?? { shows: null };
      taken.add(texture);
      return texture;
    },
    release: (texture) => {
      expect(free).not.toContain(texture);
      expect(texture.shows).not.toBeNull();
      texture.shows = null;
      taken.delete(texture);
      free.push(texture);
    },
    frame: (output) => write(output, [], photo),
    // One after the other, whether or not they are drawn in one go.
    color: (input, output, from, to, isMasked) => {
      let shown = read(input);
      for (let i = from; i < to; i++) {
        const { tint } = overlays[i]!.modules;
        const isWhole = !isMasked || isAll(i);
        shown = textOf([shown, tint, isWhole ? null : whereOf(i)]);
      }
      expect(output.shows).toBeNull();
      work.count++;
      output.shows = shown;
    },
    pass: ({ plugin, params, input, output, mask, people }) =>
      write(
        output,
        [
          input,
          ...(plugin.looksAtMask ? [mask()] : []),
          ...(plugin.looksAtPeople ? [people()] : []),
        ],
        [plugin.id, params],
      ),
    people: (_, output) => write(output, [], "people"),
    cover: (below, output, index) =>
      write(output, [below], ["cover", whereOf(index)]),
    composite: (below, drawn, output, index) =>
      write(output, [below, drawn], ["over", whereOf(index)]),
    blend: ({ blend, opacity }, place, { source, blended, branch }, output) =>
      write(output, [source, blended, branch], [blend, opacity, place]),
  };
  return { painter, work, taken };
}

const roomy: MemoryLimits = { bytes: 99, large: 99, small: 0, smallBytes: 0 };

/** Something that draws one graph after the other. */
function createDesk(limits: MemoryLimits | null) {
  const free: Texture[] = [];
  const memory =
    limits &&
    createMemory<Texture>({
      limits,
      bytesOf: () => 1,
      drop: (texture) => {
        expect(texture.shows).not.toBeNull();
        texture.shows = null;
      },
    });
  const identityOf = createIdentities();
  const view = {};
  return (graph: Graph, photo = "photo") => {
    const overlays = overlaysOf(graph);
    const { painter, work, taken } = createPainter(overlays, photo, free);
    memory?.begin(view);
    const drawing = createDrawing<Texture>({
      ...{ painter, overlays, plugins, photo, identityOf },
      memory: memory ?? noMemory(),
      pictureOf: () => null,
    });
    const drawn = drawing.draw(planSteps(graph, plugins));
    const { shows } = drawn;
    expect(shows).not.toBeNull();
    drawing.free(drawn);
    // All that was taken is given back or kept.
    for (const texture of taken) expect(memory?.holds(texture)).toBe(true);
    memory?.settle();
    return { shows, work: work.count };
  };
}

const amount = fc.record({ amount: fc.nat(2) });
const overlay: fc.Arbitrary<Overlay> = fc.record({
  modules: fc.record(
    { tint: amount, blur: amount, around: amount, among: amount },
    { requiredKeys: [] },
  ),
  opacity: fc.constantFrom(0, 0.5, 1),
  mask: fc.oneof(
    fc.constant({ kind: "all" as const }),
    fc.record({
      kind: fc.constant("linear" as const),
      angle: fc.nat(1),
      position: fc.constant(0.5),
      softness: fc.constant(0.5),
      inverted: fc.boolean(),
    }),
  ),
});
const graph = anyGraph(overlay);
const limits = fc.record({
  ...{ bytes: fc.nat(6), large: fc.nat(6) },
  ...{ small: fc.constant(0), smallBytes: fc.constant(0) },
});

/** A graph after some changes, each of one place in the one before. */
const session = fc
  .tuple(
    graph,
    fc.array(fc.record({ place: fc.nat(), step: overlay, photo: fc.nat(1) }), {
      maxLength: 12,
    }),
  )
  .map(([first, changes]) => {
    let last = first;
    return [
      { graph: first, photo: "0" },
      ...changes.map(({ place, step, photo }) => {
        const at = place % (last.length + 1);
        last = [...last.slice(0, at), step, ...last.slice(at + 1)];
        return { graph: last, photo: String(photo) };
      }),
    ];
  });

describe("createDrawing", () => {
  it("draws the same with a memory as without, whatever was drawn before", async () => {
    await fc.assert(
      fc.property(limits, session, (limits, drawings) => {
        const draw = createDesk(limits);
        for (const { graph, photo } of drawings) {
          const { shows } = draw(graph, photo);
          expect(shows).toBe(createDesk(null)(graph, photo).shows);
        }
      }),
      { numRuns: 500 },
    );
  }, 30_000);

  it("makes a mask from the colors below its own step", async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 1, max: 9 }), (tint) => {
        const step = (modules: Overlay["modules"]): Overlay => ({
          ...{ modules, mask: { kind: "all" }, opacity: 1 },
        });
        const [before, around] = [{ tint: { amount: tint } }, { amount: 1 }];
        // The module draws on the same colors in both. Its mask does not.
        const graphs = [
          [step(before), step({ around })],
          [step({ ...before, around })],
        ];
        const draw = createDesk(roomy);
        for (const graph of [...graphs, ...graphs, ...graphs]) {
          expect(draw(graph).shows).toBe(createDesk(null)(graph).shows);
        }
      }),
    );
  });

  it("draws nothing the third time", async () => {
    await fc.assert(
      fc.property(graph, (graph) => {
        const draw = createDesk(roomy);
        draw(graph);
        draw(graph);
        expect(draw(graph).work).toBe(0);
      }),
    );
  });

  it("draws a step that changes as if there were none before it", async () => {
    await fc.assert(
      fc.property(
        graph,
        fc.uniqueArray(fc.integer({ min: 1, max: 9 }), {
          minLength: 3,
          maxLength: 6,
        }),
        fc.constantFrom("tint", "blur"),
        (before, amounts, id) => {
          const changed = (amount: number): Overlay => ({
            ...{ modules: { [id]: { amount } }, mask: { kind: "all" } },
            opacity: 1,
          });
          const draw = createDesk(roomy);
          const work = amounts.map(
            (amount) => draw([...before, changed(amount)]).work,
          );
          // From the third on, that step alone.
          for (const count of work.slice(2)) expect(count).toBe(1);
          // The photo in its frame comes before any step.
          expect(work[0]).toBeGreaterThan(1);
        },
      ),
    );
  });

  it("draws again only what follows in a step with many edits", async () => {
    await fc.assert(
      fc.property(
        fc.uniqueArray(fc.integer({ min: 1, max: 9 }), { minLength: 3 }),
        fc.uniqueArray(fc.integer({ min: 1, max: 9 }), { minLength: 3 }),
        (amounts, opacities) => {
          const step = (around: number, opacity: number): Overlay => ({
            modules: {
              ...{ tint: { amount: 1 }, blur: { amount: 1 } },
              around: { amount: around },
            },
            mask: { kind: "all" },
            opacity,
          });
          const draw = createDesk(roomy);
          const dragged = amounts.map((one) => draw([step(one, 1)]).work);
          // The mask, and the module that changes.
          expect(dragged.slice(2).every((count) => count === 2)).toBe(true);
          const only = { ...step(1, 1), modules: { blur: { amount: 1 } } };
          const faded = opacities.map(
            (one) => draw([{ ...only, opacity: one / 10 }]).work,
          );
          // Only how it is laid over the picture.
          expect(faded.slice(2).every((count) => count === 1)).toBe(true);
        },
      ),
    );
  });
});
