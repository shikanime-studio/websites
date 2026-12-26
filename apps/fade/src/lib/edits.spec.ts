import type { Layer, PhotoEdits, Stamp } from "./edits";
import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  addLayer,
  commit,
  createEdits,
  currentFork,
  describeChange,
  forkFrom,
  globalLayer,
  GlobalLayerId,
  history,
  patchLayer,
  PhotoEditsSchema,
  removeLayer,
  restore,
  setModules,
  setParam,
  setSpots,
  switchFork,
  visibleOverlays,
} from "./edits";
import { plugins } from "./plugins";

function stamps(): Stamp {
  let count = 0;
  return { id: () => `id-${count++}`, now: () => count };
}

/** Any slider of any module, and a value it can take. */
const move = fc
  .constantFrom(
    ...plugins.flatMap(({ id, params }) =>
      Object.entries(params).map(([param, spec]) => ({ id, param, spec })),
    ),
  )
  .chain(({ id, param, spec }) =>
    fc
      .oneof(
        fc.constant(spec.default),
        fc.double({ min: spec.min, max: spec.max, noNaN: true }),
      )
      // -0 is a value of its own, which JSON does not keep.
      .map((value) => ({ module: id, param, value: value + 0 })),
  );

/** One thing a user can do. `pick` says to which overlay, version or fork. */
const pick = fc.nat(20);
const step = fc.oneof(
  { weight: 4, arbitrary: fc.record({ kind: fc.constant("move"), move, pick }) },
  fc.record({ kind: fc.constant("add"), shape: fc.constantFrom("linear", "radial", "brush") }),
  fc.record({
    kind: fc.constant("patch"),
    patch: fc.record(
      {
        visible: fc.boolean(),
        opacity: fc.constantFrom(0, 0.5, 1),
        mask: fc.constant({ kind: "all" }),
      },
      { requiredKeys: [] },
    ),
    pick,
  }),
  fc.record({
    kind: fc.constant("heal"),
    spots: fc.array(
      fc.constant({
        ...{ x: 0.2, y: 0.3, fromX: 0.4, fromY: 0.5 },
        ...{ size: 0.1, clone: false },
      }),
      { maxLength: 2 },
    ),
  }),
  fc.record({
    kind: fc.constant("preset"),
    modules: fc.constantFrom({}, { light: { exposure: 1 } }),
    pick,
  }),
  fc.record({
    kind: fc.constantFrom("remove", "commit", "restore", "fork", "switch"),
    pick,
  }),
);
type Step = typeof step extends fc.Arbitrary<infer A> ? A : never;
const steps = fc.array(step, { maxLength: 25 });

const at = <A>(items: readonly A[], index: number) =>
  items[index % items.length]!;

function perform(edits: PhotoEdits, action: Step, stamp: Stamp): PhotoEdits {
  switch (action.kind) {
    case "move": {
      const { module, param, value } = action.move;
      const { id } = at(edits.draft, action.pick);
      return setParam(edits, id, module, param, value);
    }
    case "heal":
      return setSpots(edits, action.spots);
    case "add":
      return addLayer(edits, action.shape, stamp);
    case "patch":
      return patchLayer(edits, at(edits.draft, action.pick).id, action.patch);
    case "preset":
      return setModules(edits, at(edits.draft, action.pick).id, action.modules);
    case "remove":
      return removeLayer(edits, at(edits.draft, action.pick).id);
    case "commit":
      return commit(edits, stamp);
    case "restore":
      return restore(edits, at(edits.versions, action.pick).id, stamp);
    case "fork":
      return forkFrom(edits, at(edits.versions, action.pick).id, stamp);
    case "switch":
      return switchFork(edits, at(edits.forks, action.pick).id, stamp);
  }
}

/** Edits as they are after any series of steps. */
const reached = steps.map((list) => {
  const stamp = stamps();
  const edits = list.reduce(
    (now, action) => perform(now, action, stamp),
    createEdits(stamp),
  );
  return { edits, stamp };
});

describe("whatever the user does", () => {
  it("never loses or changes a version", async () => {
    await fc.assert(
      fc.property(reached, step, ({ edits, stamp }, action) => {
        const after = perform(edits, action, stamp);
        expect(after.versions.slice(0, edits.versions.length)).toEqual(
          edits.versions,
        );
        // Leaving a draft saves it first.
        if (["commit", "restore", "fork", "switch"].includes(action.kind)) {
          expect(after.versions.map(({ stack }) => stack)).toContainEqual(
            edits.draft,
          );
        } else {
          expect(after.versions).toBe(edits.versions);
        }
      }),
    );
  });

  it("only moves the fork that is being edited", async () => {
    await fc.assert(
      fc.property(reached, step, ({ edits, stamp }, action) => {
        const after = perform(edits, action, stamp);
        for (const fork of edits.forks) {
          if (fork.id === edits.fork) continue;
          expect(after.forks).toContainEqual(fork);
        }
      }),
    );
  });

  it("keeps the global overlay, at the bottom, over the whole photo", async () => {
    await fc.assert(
      fc.property(reached, ({ edits: { draft } }) => {
        expect(draft[0]).toMatchObject({
          id: GlobalLayerId,
          mask: { kind: "all" },
        });
        expect(new Set(draft.map(({ id }) => id)).size).toBe(draft.length);
        expect(new Set(draft.map(({ name }) => name)).size).toBe(draft.length);
      }),
    );
  });

  it("can be stored and read back", async () => {
    await fc.assert(
      fc.property(reached, ({ edits }) => {
        const json = Schema.fromJsonString(PhotoEditsSchema);
        const stored = Schema.encodeSync(json)(edits);
        expect(Schema.decodeSync(json)(stored)).toEqual(edits);
      }),
    );
  });
});

describe("photoEditsSchema", () => {
  it("refuses a history that refers to what it does not have", async () => {
    await fc.assert(
      fc.property(reached, pick, ({ edits }, index) => {
        const [version, fork] = [
          at(edits.versions, index),
          at(edits.forks, index),
        ];
        const refuses = (broken: Partial<PhotoEdits>) =>
          expect(Schema.is(PhotoEditsSchema)({ ...edits, ...broken })).toBe(
            false,
          );
        refuses({ fork: "gone" });
        refuses({
          forks: edits.forks.map((f) =>
            f === fork ? { ...f, head: "gone" } : f,
          ),
        });
        refuses({
          versions: edits.versions.map((v) =>
            v === version ? { ...v, parent: "gone" } : v,
          ),
        });
      }),
    );
  });
});

describe("commit", () => {
  it("adds one version, and none when nothing changed", async () => {
    await fc.assert(
      fc.property(reached, ({ edits, stamp }) => {
        const [head] = history(edits);
        const saved = commit(edits, stamp);
        expect(history(saved)[0]!.stack).toEqual(edits.draft);
        expect(commit(saved, stamp)).toBe(saved);
        const added = saved.versions.length - edits.versions.length;
        expect(added).toBe(saved === edits ? 0 : 1);
        if (added > 0) {
          expect(history(saved)[1]).toEqual(head);
          expect(history(saved)[0]!.label).not.toBe("No change");
        }
      }),
    );
  });

  it("sees no change in a slider that was moved and moved back", async () => {
    await fc.assert(
      fc.property(reached, move, pick, ({ edits, stamp }, moved, index) => {
        const saved = commit(edits, stamp);
        const { id, modules } = at(saved.draft, index);
        const { module, param, value } = moved;
        const spec = plugins.find((plugin) => plugin.id === module)!;
        const before =
          modules[module]?.[param] ?? spec.params[param]!.default;
        const away = setParam(saved, id, module, param, value);
        const back = setParam(away, id, module, param, before);
        expect(back.draft).toEqual(saved.draft);
        expect(commit(back, stamp)).toBe(back);
      }),
    );
  });
});

describe("restore, forkFrom and switchFork", () => {
  it("show exactly what was there", async () => {
    await fc.assert(
      fc.property(reached, pick, ({ edits, stamp }, index) => {
        const saved = commit(edits, stamp);
        const version = at(saved.versions, index);
        const restored = restore(saved, version.id, stamp);
        expect(restored.draft).toEqual(version.stack);
        expect(currentFork(restored).id).toBe(edits.fork);
        // It does not say "Restore "Restore ...".
        expect(history(restored)[0]!.label).not.toMatch(/Restore.*Restore/);

        const forked = forkFrom(saved, version.id, stamp);
        expect(forked.draft).toEqual(version.stack);
        expect(history(forked)[0]).toEqual(version);

        const back = switchFork(forked, edits.fork, stamp);
        expect(back.draft).toEqual(edits.draft);
        expect(history(back)).toEqual(history(saved));
      }),
    );
  });
});

describe("addLayer and removeLayer", () => {
  it("undo each other, and changes nothing below", async () => {
    await fc.assert(
      fc.property(reached, ({ edits, stamp }) => {
        const added = addLayer(edits, "radial", stamp);
        expect(added.draft.slice(0, -1)).toEqual(edits.draft);
        expect(added.draft.at(-1)).toMatchObject({ modules: {}, opacity: 1 });
        expect(removeLayer(added, added.draft.at(-1)!.id)).toEqual(edits);
        expect(removeLayer(edits, GlobalLayerId)).toBe(edits);
      }),
    );
  });

  it("numbers overlays by shape", () => {
    const stamp = stamps();
    let edits = createEdits(stamp);
    for (const shape of ["linear", "linear", "radial"] as const) {
      edits = addLayer(edits, shape, stamp);
    }
    expect(edits.draft.map(({ name }) => name)).toEqual([
      ...["Global", "Linear 1", "Linear 2", "Radial 1"],
    ]);
  });
});

describe("visibleOverlays", () => {
  it("is what is drawn: the visible overlays, bottom first", async () => {
    await fc.assert(
      fc.property(reached, ({ edits: { draft } }) => {
        const shown = draft.filter(({ visible }) => visible);
        expect(visibleOverlays(draft)).toEqual(
          shown.map(({ modules, mask, opacity, spots }) => ({
            ...{ modules, mask, opacity },
            ...(spots && { spots }),
          })),
        );
      }),
    );
  });
});

describe("setModules", () => {
  it("gives an overlay a look, and leaves its crop alone", async () => {
    const crop = fc.constantFrom<Layer["modules"][]>({}, { crop: { turns: 1 } });
    const look = fc.constantFrom<Layer["modules"][]>(
      {},
      { light: { exposure: 1 } },
      { color: { hue: 0.5 }, light: { contrast: 1 } },
    );
    await fc.assert(
      fc.property(crop, look, crop, look, (own, before, other, after) => {
        const edits = createEdits(stamps());
        const start = { ...globalLayer, modules: { ...own, ...before } };
        const { draft } = setModules(
          { ...edits, draft: [start] },
          GlobalLayerId,
          { ...other, ...after },
        );
        expect(draft[0]!.modules).toEqual({ ...own, ...after });
      }),
    );
  });
});

describe("setModules, on a masked overlay", () => {
  it("leaves out the lens, which all of the photo was taken with", () => {
    const stamp = stamps();
    const edits = addLayer(createEdits(stamp), "linear", stamp);
    const look = { light: { exposure: 1 }, lens: { distortion: 1 } };
    const { id } = edits.draft[1]!;
    const [, overlay] = setModules(edits, id, look).draft;
    expect(overlay!.modules).toEqual({ light: { exposure: 1 } });
    const [global] = setModules(edits, GlobalLayerId, look).draft;
    expect(global!.modules).toEqual(look);
  });
});

describe("describeChange", () => {
  const radial: Layer = { ...globalLayer, id: "r", name: "Radial 1" };
  const lit = { light: { exposure: 0.2 } };

  it("names what changed", () => {
    const cases: Array<[Layer[], Layer[], string]> = [
      [[globalLayer], [globalLayer], "No change"],
      [[globalLayer], [{ ...globalLayer, modules: lit }], "Exposure 0.20"],
      [[radial], [{ ...radial, modules: lit }], "Radial 1: Exposure 0.20"],
      [
        [globalLayer],
        [{ ...globalLayer, modules: { crop: { left: 0.1, turns: 1 } } }],
        "Crop",
      ],
      [[globalLayer], [globalLayer, radial], "Add Radial 1"],
      [[globalLayer, radial], [globalLayer], "Remove Radial 1"],
      [
        [radial],
        [{ ...radial, visible: false, opacity: 0.5 }],
        "Hide Radial 1, Radial 1: Opacity",
      ],
      [
        [radial],
        [{ ...radial, modules: lit, visible: false, opacity: 0.5 }],
        "3 changes",
      ],
      [
        [globalLayer, radial, { ...radial, id: "s" }],
        [globalLayer, { ...radial, id: "s" }, radial],
        "Reorder overlays",
      ],
    ];
    for (const [before, after, label] of cases) {
      expect(describeChange(before, after)).toBe(label);
    }
  });
});
