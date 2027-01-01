import type { Mask } from "@shikanime-studio/images";
import type { Layer } from "./edit-graph";
import type { PhotoEdits, Stamp } from "./edits";
import { everyColor } from "@shikanime-studio/images";
import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { plugins } from "../plugins/plugins";
import { layersIn, placesIn, stepsIn } from "./edit-graph";
import {
  addBranch,
  addLayer,
  addSplit,
  commit,
  createEdits,
  describeChange,
  forkFrom,
  formatOf,
  globalLayer,
  GlobalLayerId,
  history,
  joinSplit,
  moveStep,
  namePoint,
  NewLayerKinds,
  patchLayer,
  patchSplit,
  PhotoEditsSchema,
  removeBranch,
  removeStep,
  setModules,
  setParam,
  shownVersion,
  showVersion,
  switchFork,
} from "./edits";
import { markExported, pinVersion, writeNote, writeTitle } from "./marks";
import { setPart } from "./photo-parts";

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

const circle = {
  kind: "radial",
  ...{ x: 0.5, y: 0.5, size: 0.3 },
  ...{ softness: 0.5, inverted: false },
} as const;

/** One thing a user can do. `pick` says to which overlay, version or fork. */
const pick = fc.nat(20);
const step = fc.oneof(
  {
    weight: 4,
    arbitrary: fc.record({ kind: fc.constant("move"), move, pick }),
  },
  fc.record({
    kind: fc.constant("add"),
    shape: fc.constantFrom(...NewLayerKinds),
  }),
  fc.record({
    kind: fc.constant("patch"),
    patch: fc.record(
      {
        visible: fc.boolean(),
        opacity: fc.constantFrom(0, 0.5, 1),
        mask: fc.constantFrom<Mask>({ kind: "all" }, circle, {
          ...{ ...circle, stretch: 2, angle: 30 },
        }),
        range: fc.constantFrom(null, everyColor),
        picture: fc.constantFrom(null, "0".repeat(32), "f".repeat(32)),
      },
      { requiredKeys: [] },
    ),
    pick,
  }),
  fc.record({
    kind: fc.constant("heal"),
    spots: fc.array(
      fc.record(
        {
          ...{ x: fc.constant(0.2), y: fc.constant(0.3) },
          ...{ fromX: fc.constant(0.4), fromY: fc.constant(0.5) },
          ...{ size: fc.constant(0.1), clone: fc.constant(false) },
          fill: fc.constant({ left: 0, top: 0, step: 0.1, cells: "" }),
        },
        { requiredKeys: ["x", "y", "fromX", "fromY", "size", "clone"] },
      ),
      { maxLength: 2 },
    ),
  }),
  fc.record({
    kind: fc.constant("reshape"),
    strokes: fc.array(
      fc.constant({
        ...{ kind: "push", size: 0.1, strength: 1 },
        points: [0.2, 0.2, 0.3, 0.2],
      } as const),
      { maxLength: 2 },
    ),
  }),
  fc.record({
    kind: fc.constant("preset"),
    modules: fc.constantFrom({}, { light: { exposure: 1 } }),
    pick,
  }),
  fc.record({
    kind: fc.constantFrom("remove", "commit", "show", "fork", "switch"),
    pick,
  }),
  fc.record({
    kind: fc.constant("pin"),
    state: fc.constantFrom("pinned", "unpinned"),
    pick,
  }),
  fc.record({ kind: fc.constant("title"), text: fc.string(), pick }),
  fc.record({ kind: fc.constant("note"), text: fc.string(), pick }),
  fc.record({ kind: fc.constant("export"), pick }),
  {
    weight: 2,
    arbitrary: fc.record({
      kind: fc.constantFrom("split", "unbranch", "join"),
      pick,
    }),
  },
  {
    weight: 2,
    arbitrary: fc.record({ kind: fc.constant("place"), pick, to: pick }),
  },
);
type Step = typeof step extends fc.Arbitrary<infer A> ? A : never;
const steps = fc.array(step, { maxLength: 25 });

const at = <A>(items: readonly A[], index: number) =>
  items[index % items.length]!;

function perform(edits: PhotoEdits, action: Step, stamp: Stamp): PhotoEdits {
  switch (action.kind) {
    case "move": {
      const { module, param, value } = action.move;
      const { id } = at(layersIn(edits.draft), action.pick);
      return setParam(edits, id, module, param, value);
    }
    case "heal": {
      const { spots } = action;
      return setPart(edits, "heal", spots.length ? spots : undefined, stamp);
    }
    case "reshape": {
      const { strokes } = action;
      const value = strokes.length ? strokes : undefined;
      return setPart(edits, "reshape", value, stamp);
    }
    case "add":
      return addLayer(edits, action.shape, stamp);
    case "patch":
      return patchLayer(
        edits,
        at(layersIn(edits.draft), action.pick).id,
        action.patch,
      );
    case "preset":
      return setModules(
        edits,
        at(layersIn(edits.draft), action.pick).id,
        action.modules,
      );
    case "remove":
      return removeStep(edits, at(stepsIn(edits.draft), action.pick).id);
    case "split": {
      const after = at(placesIn(edits.draft), action.pick);
      return addSplit(edits, stamp, { after });
    }
    case "unbranch":
      return removeBranch(edits, at(placesIn(edits.draft), action.pick));
    case "join": {
      const splits = stepsIn(edits.draft).filter((s) => "branches" in s);
      if (splits.length === 0) return edits;
      const { id, branches } = at(splits, action.pick);
      return joinSplit(edits, id, at(branches, action.pick).id);
    }
    case "place": {
      const { id } = at(stepsIn(edits.draft), action.pick);
      const moved = stepsIn(edits.draft).filter((s) => s.id === id);
      const to = at(placesIn(edits.draft), action.to);
      return placesIn(moved).includes(to) ? edits : moveStep(edits, id, to);
    }
    case "pin": {
      const { id } = at(edits.versions, action.pick);
      return pinVersion(edits, id, action.state, stamp);
    }
    case "note": {
      const { id } = at(edits.versions, action.pick);
      return writeNote(edits, id, action.text, stamp);
    }
    case "title": {
      const { id } = at(edits.versions, action.pick);
      return writeTitle(edits, id, action.text, stamp);
    }
    case "export": {
      const { id } = at(edits.versions, action.pick);
      return markExported(edits, id, stamp.now());
    }
    case "commit":
      return commit(edits, stamp);
    case "show":
      return showVersion(edits, at(edits.versions, action.pick).id, stamp);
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
        if (["commit", "show", "fork", "switch"].includes(action.kind)) {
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
        const [steps, places] = [stepsIn(draft), placesIn(draft)];
        expect(new Set(places).size).toBe(places.length);
        expect(new Set(steps.map(({ name }) => name)).size).toBe(steps.length);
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
        refuses({ shown: "gone" });
        refuses({ pins: [{ version: "gone", at: 0, state: "pinned" }] });
        refuses({ notes: [{ version: "gone", at: 0, text: "" }] });
        refuses({ titles: [{ version: "gone", at: 0, text: "" }] });
        refuses({ exports: [{ version: "gone", at: 0 }] });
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
        const head = shownVersion(edits);
        const saved = commit(edits, stamp);
        expect(shownVersion(saved).stack).toEqual(edits.draft);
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
        const { id, modules } = at(layersIn(saved.draft), index);
        const { module, param, value } = moved;
        const spec = plugins.find((plugin) => plugin.id === module)!;
        const before = modules[module]?.[param] ?? spec.params[param]!.default;
        const away = setParam(saved, id, module, param, value);
        const back = setParam(away, id, module, param, before);
        expect(back.draft).toEqual(saved.draft);
        expect(commit(back, stamp)).toBe(back);
      }),
    );
  });
});

describe("showVersion, forkFrom and switchFork", () => {
  it("show exactly what was there", async () => {
    await fc.assert(
      fc.property(reached, pick, ({ edits, stamp }, index) => {
        const saved = commit(edits, stamp);
        const version = at(saved.versions, index);
        const shown = showVersion(saved, version.id, stamp);
        expect(shownVersion(shown)).toEqual(version);
        expect(shown.draft).toEqual(version.stack);
        expect(history(shown)).toContainEqual(version);
        expect(showVersion(shown, version.id, stamp)).toBe(shown);

        const forked = forkFrom(saved, version.id, stamp);
        expect(forked.draft).toEqual(version.stack);
        expect(history(forked)[0]).toEqual(version);

        const back = switchFork(forked, saved.fork, stamp);
        expect(shownVersion(back)).toEqual(history(saved)[0]);
        expect(history(back)).toEqual(history(saved));
      }),
    );
  });
});

describe("an edit made from an older version", () => {
  it("starts a fork, and leaves every version and fork as it was", async () => {
    await fc.assert(
      fc.property(reached, pick, ({ edits, stamp }, index) => {
        const saved = commit(edits, stamp);
        const version = at(saved.versions, index);
        const shown = showVersion(saved, version.id, stamp);
        // Looking adds nothing.
        expect(shown.versions).toBe(saved.versions);
        expect(shown.forks).toBe(saved.forks);

        const edited = commit(addLayer(shown, "radial", stamp), stamp);
        const [added, before] = history(edited);
        expect(added!.stack).toEqual(edited.draft);
        expect(before).toEqual(version);
        expect(edited.shown).toBeUndefined();
        const isNewest = shown.shown === undefined;
        expect(edited.forks).toHaveLength(
          saved.forks.length + (isNewest ? 0 : 1),
        );
        for (const fork of saved.forks) {
          if (isNewest && fork.id === shown.fork) continue;
          expect(edited.forks).toContainEqual(fork);
        }
      }),
    );
  });
});

describe("addLayer, addSplit and removeStep", () => {
  it("add an overlay of any kind that stores no default", async () => {
    await fc.assert(
      fc.property(
        reached,
        fc.constantFrom(...NewLayerKinds),
        ({ edits, stamp }, kind) => {
          const added = addLayer(edits, kind, stamp, { id: "new" });
          const { modules } = layersIn(added.draft).find(
            ({ id }) => id === "new",
          )!;
          for (const [module, params] of Object.entries(modules)) {
            const spec = plugins.find((plugin) => plugin.id === module)!;
            for (const [param, value] of Object.entries(params)) {
              expect(value).not.toBe(spec.params[param]!.default);
            }
          }
        },
      ),
    );
  });

  it("undo each other, wherever it is, and change nothing else", async () => {
    await fc.assert(
      fc.property(reached, pick, ({ edits, stamp }, index) => {
        const after = at(placesIn(edits.draft), index);
        for (const added of [
          addLayer(edits, "radial", stamp, { id: "new", after }),
          addSplit(edits, stamp, { id: "new", after }),
        ]) {
          const places = placesIn(added.draft);
          expect(places).toContain("new");
          expect(removeStep(added, "new")).toEqual(edits);
        }
        const last = addLayer(edits, "radial", stamp).draft.at(-1);
        expect(last).toMatchObject({ modules: {}, opacity: 1 });
        expect(removeStep(edits, GlobalLayerId)).toBe(edits);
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

describe("moveStep", () => {
  it("takes a step along with all that is in it, and loses none", async () => {
    await fc.assert(
      fc.property(reached, pick, pick, ({ edits }, a, b) => {
        const steps = stepsIn(edits.draft);
        fc.pre(steps.length > 1);
        const moved = steps[1 + (a % (steps.length - 1))]!;
        const rest = removeStep(edits, moved.id);
        const after = at(placesIn(rest.draft), b);
        const there = moveStep(edits, moved.id, after);
        expect(stepsIn(there.draft)).toContain(moved);
        expect(placesIn(there.draft)).toHaveLength(
          placesIn(edits.draft).length,
        );
        expect(removeStep(there, moved.id)).toEqual(rest);
        const places = placesIn(there.draft);
        expect(places.indexOf(moved.id)).toBeGreaterThan(places.indexOf(after));
      }),
    );
  });
});

describe("joinSplit", () => {
  it("leaves the steps of one branch where the split was", () => {
    const stamp = stamps();
    const own = { id: "s", branches: ["left", "right"] };
    let edits = addSplit(createEdits(stamp), stamp, own);
    edits = addLayer(edits, "radial", stamp, { id: "a", after: "left" });
    edits = addLayer(edits, "radial", stamp, { id: "b", after: "a" });
    edits = addLayer(edits, "linear", stamp, { id: "c", after: "right" });
    edits = addLayer(edits, "linear", stamp, { id: "d" });
    const idsOf = ({ draft }: PhotoEdits) => placesIn(draft);
    expect(idsOf(edits)).toEqual([
      ...[GlobalLayerId, "left", "a", "b", "right", "c", "s", "d"],
    ]);
    expect(idsOf(joinSplit(edits, "s", "left"))).toEqual([
      ...[GlobalLayerId, "a", "b", "d"],
    ]);
    expect(joinSplit(edits, "s", "gone")).toBe(edits);
  });
});

describe("formatOf", () => {
  it("is that of older builds until something needs a newer one, such as a split, a range, a pin or a crop of its own, and stays so", async () => {
    await fc.assert(
      fc.property(reached, ({ edits, stamp }) => {
        const all = [
          edits.draft,
          ...edits.versions.map((v) => v.stack),
        ].flatMap(stepsIn);
        const hasSplit = all.some((s) => "branches" in s);
        const hasRange = all.some((s) => "range" in s);
        const hasPicture = all.some((s) => "picture" in s);
        const hasFill = all.some(
          (s) => "spots" in s && s.spots?.some((spot) => spot.fill),
        );
        const isBent = all.some((s) => "reshape" in s);
        const isEllipse = all.some(
          (s) =>
            "mask" in s &&
            s.mask.kind === "radial" &&
            (s.mask.stretch !== undefined || s.mask.angle !== undefined),
        );
        const hasOwnPart = all.some(
          (s) =>
            s.id !== GlobalLayerId &&
            "modules" in s &&
            ("crop" in s.modules ||
              "lens" in s.modules ||
              s.spots !== undefined ||
              s.reshape !== undefined),
        );
        const needs: ReadonlyArray<readonly [boolean, number]> = [
          [edits.titles !== undefined, 11],
          [edits.exports !== undefined, 10],
          [hasOwnPart, 9],
          [Boolean(edits.pins ?? edits.notes), 8],
          [isEllipse, 7],
          [isBent, 6],
          [hasFill, 5],
          [hasPicture, 4],
          [hasRange, 3],
        ];
        const least = needs.find(([isNeeded]) => isNeeded)?.[1] ?? 1;
        expect(formatOf(edits)).toBe(Math.max(least, hasSplit ? 2 : 1));
        const split = commit(addSplit(edits, stamp, { id: "s" }), stamp);
        expect(formatOf(removeStep(split, "s"))).toBe(Math.max(least, 2));
      }),
    );
  });
});

describe("setModules", () => {
  it("gives an overlay a look, and leaves its crop alone", async () => {
    const crop = fc.constantFrom<Layer["modules"][]>(
      {},
      { crop: { turns: 1 } },
    );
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
        expect((draft[0] as Layer).modules).toEqual({ ...own, ...after });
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
    const [, overlay] = setModules(edits, id, look).draft as Layer[];
    expect(overlay!.modules).toEqual({ light: { exposure: 1 } });
    const [global] = setModules(edits, GlobalLayerId, look).draft as Layer[];
    expect(global!.modules).toEqual(look);
  });
});

describe("describeChange, of a split", () => {
  it("says what was done to it", () => {
    const stamp = stamps();
    const own = { id: "s", branches: ["left", "right"] };
    const layer = addLayer(createEdits(stamp), "radial", stamp, { id: "a" });
    const split = addSplit(layer, stamp, own);
    const said = (after: PhotoEdits) =>
      describeChange(split.draft, after.draft);
    expect(describeChange(layer.draft, split.draft)).toBe("Add Split 1");
    expect(said(moveStep(split, "a", "left"))).toBe("Move steps");
    expect(said(patchSplit(split, "s", { blend: "mix" }))).toBe(
      "Split 1: Blend, mix",
    );
    expect(said(addBranch(split, "s", "third"))).toBe("Split 1: Add branch");
    expect(said(removeStep(split, "s"))).toBe("Remove Split 1");
  });
});

describe("describeChange", () => {
  const mask = { kind: "brush", strokes: [], inverted: false } as const;
  const radial: Layer = { ...globalLayer, id: "r", name: "Radial 1", mask };
  const lit = { light: { exposure: 0.2 } };
  const whole = { ...globalLayer, id: "w", name: "Mine" };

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
      [[radial], [{ ...radial, range: everyColor }], "Radial 1: Color range"],
      [[globalLayer], [globalLayer, radial], "Add Radial 1"],
      // A step for the whole photo is what it does, and not its name.
      [[globalLayer], [globalLayer, whole], "Add Mine"],
      [
        [globalLayer],
        [globalLayer, { ...whole, modules: lit }],
        "Exposure 0.20",
      ],
      [[whole], [{ ...whole, modules: lit }], "Exposure 0.20"],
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
        "Move steps",
      ],
    ];
    for (const [before, after, label] of cases) {
      expect(describeChange(before, after)).toBe(label);
    }
  });
});

describe("namePoint", () => {
  const stamp = stamps();
  const Blacks = { module: "saturation", param: "byLightBlacks" };
  const name = fc.string({ minLength: 1, maxLength: 40 });
  const named = (edits: PhotoEdits) =>
    layersIn(edits.draft).find(({ id }) => id === GlobalLayerId)?.names ?? {};

  it("keeps a name until it is taken back, and nothing of it then", async () => {
    await fc.assert(
      fc.property(name, (own) => {
        const start = createEdits(stamp);
        const after = namePoint(start, GlobalLayerId, { ...Blacks, name: own });
        expect(named(after)).toEqual({ saturation: { byLightBlacks: own } });
        expect(formatOf(after)).toBe(12);
        const back = namePoint(after, GlobalLayerId, { ...Blacks, name: "" });
        expect(back.draft).toEqual(start.draft);
      }),
    );
  });

  it("is forgotten with its point, and not when that is moved", async () => {
    const place = fc.integer({ min: 0, max: 100 }).map((value) => value / 100);
    await fc.assert(
      fc.property(name, place, (own, at) => {
        const start = createEdits(stamp);
        const after = namePoint(start, GlobalLayerId, { ...Blacks, name: own });
        const put = (value: number) =>
          setParam(
            after,
            GlobalLayerId,
            "saturation",
            `${Blacks.param}At`,
            value,
          );
        expect(named(put(at))).toEqual(named(after));
        expect(named(put(-1))).toEqual({});
      }),
    );
  });
});
