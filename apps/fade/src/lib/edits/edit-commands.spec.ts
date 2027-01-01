import type { ColorRange } from "@shikanime-studio/images";
import type { DraftCommand, EditCommand } from "./edit-commands";
import type { PhotoEdits, Stamp } from "./edits";
import { everyColor } from "@shikanime-studio/images";
import { Result, Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { plugins } from "../plugins/plugins";
import {
  EditCommandSchema,
  NotAllowed,
  NotFound,
  OutOfRange,
  run,
  runAll,
} from "./edit-commands";
import { drawnGraph, layersIn, placesIn, stepsIn } from "./edit-graph";
import {
  commit,
  createEdits,
  GlobalLayerId,
  history,
  PhotoEditsSchema,
} from "./edits";

function stamps(): Stamp {
  let count = 0;
  return { id: () => `id-${count++}`, now: () => count };
}

/** An id that may be of something, and often is once a few exist. */
const id = fc.constantFrom(
  ...[GlobalLayerId, "a", "b", "s", "left", "right", "id-0", "id-1", "gone"],
);
const mask = fc.constantFrom(
  { kind: "all" } as const,
  { kind: "brush", strokes: [], inverted: true } as const,
);

const range = fc.constantFrom(
  everyColor,
  { ...everyColor, hue: 0.6, hueWidth: 0.2 },
  { ...everyColor, hueWidth: 2 },
  { ...everyColor, saturationLow: 0.8, saturationHigh: 0.2 },
);

/** Any parameter, at a value that is mostly within its range. */
const setting = fc
  .constantFrom(
    ...plugins.flatMap((plugin) =>
      Object.entries(plugin.params).map(([param, spec]) => ({
        ...{ module: plugin.id, param, spec },
      })),
    ),
  )
  .chain(({ module, param, spec: { min, max } }) =>
    fc
      .oneof(
        { weight: 6, arbitrary: fc.constantFrom(min, max) },
        { weight: 1, arbitrary: fc.constantFrom(min - 1, max + 1) },
      )
      .map((value) => ({ module, param, value })),
  );

/** Where a picture lies, mostly on the photo. */
const area = fc.record({
  ...{ left: fc.constantFrom(0, 0.25), top: fc.constantFrom(0, 0.5, 2) },
  ...{ width: fc.constantFrom(0.25, 1), height: fc.constant(0.5) },
});

const draftCommand: fc.Arbitrary<DraftCommand> = fc.oneof(
  fc
    .tuple(id, setting)
    .map(([layer, set]) => ({ _tag: "adjust" as const, layer, ...set })),
  fc.tuple(id, setting).map(([layer, { module, param, value }]) => ({
    ...{ _tag: "applyModules" as const, layer },
    modules: { [module]: { [param]: value } },
  })),
  fc.record({
    _tag: fc.constant("crop" as const),
    patch: fc.record(
      { left: fc.constantFrom(0, 0.5, 2), turns: fc.constantFrom(0, 1, 1.5) },
      { requiredKeys: [] },
    ),
  }),
  fc.record(
    {
      _tag: fc.constant("addLayer" as const),
      kind: fc.constantFrom(
        "linear" as const,
        "brush" as const,
        "range" as const,
        "whole" as const,
      ),
      id: fc.constantFrom("a", "b"),
      name: fc.constantFrom("Sky", "Linear 1"),
      ...{ mask, range },
      after: id,
    },
    { requiredKeys: ["_tag", "kind"] },
  ),
  fc.record({
    _tag: fc.constant("patchLayer" as const),
    id,
    patch: fc.record(
      {
        name: fc.constantFrom("Sky", "Global"),
        opacity: fc.constantFrom(0, 0.5, 1.5),
        mask,
        range: fc.option(range),
        picture: fc.option(fc.constant("0".repeat(32))),
      },
      { requiredKeys: [] },
    ),
  }),
  fc.record(
    {
      _tag: fc.constant("addSplit" as const),
      id: fc.constantFrom("s", "a"),
      name: fc.constant("Sky"),
      blend: fc.constantFrom("mix" as const, "lighten" as const),
      branches: fc.constantFrom(["left", "right"], ["a", "b", "left"]),
      after: id,
    },
    { requiredKeys: ["_tag"] },
  ),
  fc.record({
    ...{ _tag: fc.constant("patchSplit" as const), id },
    patch: fc.record(
      { opacity: fc.constantFrom(0.5, 2), name: fc.constant("Sky") },
      { requiredKeys: [] },
    ),
  }),
  fc.record({ _tag: fc.constant("joinSplit" as const), id, branch: id }),
  fc.record(
    { _tag: fc.constant("addBranch" as const), split: id, id },
    { requiredKeys: ["_tag", "split"] },
  ),
  fc.record({
    _tag: fc.constantFrom("removeStep" as const, "removeBranch" as const),
    id,
  }),
  fc.record({ _tag: fc.constant("moveStep" as const), id, after: id }),
  fc.record({
    ...{ _tag: fc.constant("fillLayer" as const), layer: id },
    filling: fc.option(
      fc.record({ picture: fc.constant("1".repeat(32)), area }),
    ),
  }),
);
const command: fc.Arbitrary<EditCommand> = fc.oneof(
  { weight: 4, arbitrary: draftCommand },
  fc.record({
    _tag: fc.constantFrom("showVersion" as const, "fork" as const),
    version: id,
  }),
  fc.record({ _tag: fc.constant("switchFork" as const), fork: id }),
  fc.constant({ _tag: "commit" as const }),
);

/** The edits after any commands, some of which were refused. */
const reached = fc.array(command, { maxLength: 20 }).map((commands) => {
  const stamp = stamps();
  const edits = commands.reduce(
    (now, next) => Result.getOrElse(run(now, next, stamp), () => now),
    createEdits(stamp),
  );
  return { edits, stamp };
});

const isWhole = ({ draft }: PhotoEdits) => {
  expect(draft[0]).toMatchObject({ id: GlobalLayerId, mask: { kind: "all" } });
  const names = stepsIn(draft).map(({ name }) => name);
  for (const list of [placesIn(draft), names]) {
    expect(new Set(list).size).toBe(list.length);
  }
};

describe("run", () => {
  it("answers any command with edits that can be saved, or a refusal", async () => {
    await fc.assert(
      fc.property(reached, command, ({ edits, stamp }, next) => {
        const result = run(edits, next, stamp);
        if (Result.isFailure(result)) {
          expect(result.failure.message).not.toBe("");
          return;
        }
        const after = result.success;
        isWhole(after);
        expect(Schema.is(PhotoEditsSchema)(after)).toBe(true);
        expect(after.versions.slice(0, edits.versions.length)).toEqual(
          edits.versions,
        );
      }),
    );
  });

  it("can be told by text", async () => {
    const json = Schema.fromJsonString(EditCommandSchema);
    await fc.assert(
      fc.property(command, (next) => {
        const text = Schema.encodeSync(json)(next);
        expect(Schema.decodeSync(json)(text)).toEqual(next);
      }),
    );
  });

  it("gives any overlay but the global one a color range, and takes it", () => {
    const stamp = stamps();
    const patch = (edits: PhotoEdits, id: string, range: ColorRange | null) =>
      run(edits, { _tag: "patchLayer", id, patch: { range } }, stamp);
    const added = Result.getOrThrow(
      run(
        createEdits(stamp),
        { _tag: "addLayer", kind: "range", id: "a" },
        stamp,
      ),
    );
    expect(added.draft[1]).toMatchObject({
      ...{ name: "Range 1", mask: { kind: "all" }, range: everyColor },
    });
    const blues = { ...everyColor, hue: 0.6, hueWidth: 0.2 };
    const limited = Result.getOrThrow(patch(added, "a", blues));
    expect(drawnGraph(limited.draft)[1]).toMatchObject({ range: blues });
    const freed = Result.getOrThrow(patch(limited, "a", null));
    expect(drawnGraph(freed.draft)[1]).not.toHaveProperty("range");
    for (const [id, wrong] of [
      [GlobalLayerId, blues],
      ["a", { ...blues, softness: 1.1 }],
      ["a", { ...blues, brightnessLow: 0.6, brightnessHigh: 0.5 }],
    ] as const) {
      expect(Result.isFailure(patch(added, id, wrong))).toBe(true);
    }
  });

  it("draws an overlay with a picture until it has none again", async () => {
    const pictureId = fc.stringMatching(/^[0-9a-f]{32}$/);
    await fc.assert(
      fc.property(pictureId, pictureId, (first, second) => {
        const stamp = stamps();
        const patched = [first, second, null].reduce<PhotoEdits>(
          (edits, picture) => {
            const next = Result.getOrThrow(
              run(
                edits,
                { _tag: "patchLayer", id: GlobalLayerId, patch: { picture } },
                stamp,
              ),
            );
            const [drawn] = drawnGraph(next.draft);
            if (picture) expect(drawn).toMatchObject({ picture });
            else expect(drawn).not.toHaveProperty("picture");
            return next;
          },
          createEdits(stamp),
        );
        expect(patched.draft).toEqual(createEdits(stamps()).draft);
      }),
    );
  });

  it("fills what is painted, until it is taken away again", async () => {
    const pictureId = fc.stringMatching(/^[0-9a-f]{32}$/);
    await fc.assert(
      fc.property(pictureId, area, (picture, place) => {
        fc.pre(place.top <= 1);
        const stamp = stamps();
        const does = (edits: PhotoEdits, next: EditCommand) =>
          Result.getOrThrow(run(edits, next, stamp));
        const painted = does(createEdits(stamp), {
          ...{ _tag: "addLayer", kind: "aifill", id: "a" },
        });
        const fill = {
          _tag: "fillLayer",
          layer: "a",
          filling: { picture, area: place },
        } as const;
        const edited = does(does(painted, fill), {
          ...{ _tag: "adjust", layer: "a", module: "light" },
          ...{ param: "exposure", value: 1 },
        });
        expect(drawnGraph(edited.draft)[1]).toMatchObject({ picture });
        const [, freed] = drawnGraph(
          does(edited, { ...fill, filling: null }).draft,
        );
        expect(freed).not.toHaveProperty("picture");
        expect(freed).toMatchObject({ modules: { light: { exposure: 1 } } });
        // The whole photo is nothing that anyone painted.
        const whole = run(edited, { ...fill, layer: GlobalLayerId }, stamp);
        expect(Result.isFailure(whole)).toBe(true);
      }),
    );
  });

  it("takes a value exactly when its slider does", async () => {
    await fc.assert(
      fc.property(setting, ({ module, param, value }) => {
        const stamp = stamps();
        const edits = createEdits(stamp);
        const next = {
          _tag: "adjust",
          layer: GlobalLayerId,
          module,
          param,
          value,
        } as const;
        const { min, max } = plugins.find((p) => p.id === module)!.params[
          param
        ]!;
        const result = run(edits, next, stamp);
        expect(Result.isSuccess(result)).toBe(value >= min && value <= max);
      }),
    );
  });

  it("moves a step anywhere but into itself", async () => {
    await fc.assert(
      fc.property(reached, fc.nat(9), fc.nat(9), ({ edits, stamp }, a, b) => {
        const steps = stepsIn(edits.draft).slice(1);
        fc.pre(steps.length > 0);
        const moved = steps[a % steps.length]!;
        const places = placesIn(edits.draft);
        const after = places[b % places.length]!;
        const next = { _tag: "moveStep", id: moved.id, after } as const;
        const result = run(edits, next, stamp);
        const isInside = placesIn([moved]).includes(after);
        expect(Result.isSuccess(result)).toBe(!isInside);
      }),
    );
  });

  it("says why not", () => {
    const stamp = stamps();
    const start = createEdits(stamp);
    const linear = { _tag: "addLayer", kind: "linear", id: "a" } as const;
    const split = { _tag: "addSplit", id: "s", branches: ["left", "right"] };
    const edits = [linear, split as EditCommand].reduce(
      (now, next) => Result.getOrThrow(run(now, next, stamp)),
      start,
    );
    const adjust = { _tag: "adjust", layer: "a", module: "light" } as const;
    const cases: Array<[EditCommand, unknown]> = [
      [{ ...adjust, layer: "gone", param: "exposure", value: 1 }, NotFound],
      [{ ...adjust, param: "constructor", value: 1 }, NotFound],
      [{ ...adjust, module: "gone", param: "exposure", value: 1 }, NotFound],
      [{ ...adjust, param: "exposure", value: 9 }, OutOfRange],
      [{ ...adjust, module: "crop", param: "left", value: 0.1 }, NotAllowed],
      [{ _tag: "crop", patch: { turns: 0.5 } }, NotAllowed],
      [linear, NotAllowed],
      [{ ...linear, id: "b", mask: { kind: "all" } }, NotAllowed],
      [{ _tag: "removeStep", id: GlobalLayerId }, NotAllowed],
      [{ ...linear, id: "b", after: "gone" }, NotFound],
      [{ _tag: "moveStep", id: "a", after: "gone" }, NotFound],
      [{ _tag: "moveStep", id: "a", after: "a" }, NotAllowed],
      [{ _tag: "moveStep", id: GlobalLayerId, after: "a" }, NotAllowed],
      [{ _tag: "addSplit", id: "a" }, NotAllowed],
      [{ _tag: "addSplit", id: "b", branches: ["b", "c"] }, NotAllowed],
      [{ _tag: "patchSplit", id: "a", patch: {} }, NotFound],
      [{ _tag: "patchSplit", id: "s", patch: { opacity: 2 } }, OutOfRange],
      [{ _tag: "patchSplit", id: "s", patch: { name: "Global" } }, NotAllowed],
      [{ _tag: "patchLayer", id: "a", patch: { name: "Global" } }, NotAllowed],
      [{ _tag: "removeBranch", id: "left" }, NotAllowed],
      [{ _tag: "removeBranch", id: "s" }, NotFound],
      [{ _tag: "joinSplit", id: "s", branch: "gone" }, NotFound],
      [{ _tag: "moveStep", id: "s", after: "left" }, NotAllowed],
      [{ _tag: "showVersion", version: "gone" }, NotFound],
      [{ _tag: "switchFork", fork: "gone" }, NotFound],
    ];
    for (const [next, refusal] of cases) {
      const result = run(edits, next, stamp);
      expect(Result.isFailure(result) && result.failure).toBeInstanceOf(
        refusal,
      );
    }
  });
});

describe("runAll", () => {
  const author = { kind: "assistant", name: "Claude" } as const;
  const commands = fc.array(draftCommand, { maxLength: 6 });

  it("does what the commands do one by one, or nothing", async () => {
    await fc.assert(
      fc.property(reached, commands, ({ edits, stamp }, list) => {
        const result = runAll(edits, list, { author }, stamp);
        // The ids that are made up differ between the two, and nothing else.
        const plain = ({ draft }: PhotoEdits) =>
          layersIn(draft).map(({ id: _, ...layer }) => layer);
        let expected = edits;
        for (const [index, next] of list.entries()) {
          const one = run(expected, next, stamp);
          if (Result.isFailure(one)) {
            const refusal = one.failure;
            expect(result).toEqual(Result.fail({ index, refusal }));
            return;
          }
          expected = one.success;
        }
        expect(plain(Result.getOrThrow(result))).toEqual(plain(expected));
      }),
    );
  });

  it("is one version by its author, after what the person had", async () => {
    await fc.assert(
      fc.property(reached, commands, ({ edits, stamp }, list) => {
        const options = { label: "Warmer sky", author };
        const result = runAll(edits, list, options, stamp);
        if (Result.isFailure(result)) return;
        const after = result.success;
        if (after === edits) return;
        const [made, before] = history(after);
        expect(made).toMatchObject({ label: "Warmer sky", author });
        expect(made!.stack).toEqual(after.draft);
        expect(before!.stack).toEqual(edits.draft);
        // Restoring that one is all it takes to undo the whole of it.
        const undo = { _tag: "showVersion", version: before!.id } as const;
        const undone = Result.getOrThrow(run(after, undo, stamp));
        expect(undone.draft).toEqual(edits.draft);
        expect(after.versions).toHaveLength(
          commit(edits, stamp).versions.length + 1,
        );
      }),
    );
  });

  it("can make a split and work in it, in one go", () => {
    const stamp = stamps();
    const lit = { module: "light", param: "exposure", value: 1 };
    const commands: DraftCommand[] = [
      { _tag: "addLayer", kind: "linear", id: "sky" },
      { _tag: "addSplit", id: "s", branches: ["left", "right"], blend: "mix" },
      { _tag: "moveStep", id: "sky", after: "left" },
      { _tag: "addLayer", kind: "radial", id: "face", after: "right" },
      { _tag: "adjust", layer: "face", ...lit },
    ];
    const result = runAll(createEdits(stamp), commands, { author }, stamp);
    const { draft, versions } = Result.getOrThrow(result);
    expect(versions).toHaveLength(2);
    expect(draft[1]).toMatchObject({
      blend: "mix",
      branches: [
        { id: "left", steps: [{ id: "sky" }] },
        { id: "right", steps: [{ modules: { light: { exposure: 1 } } }] },
      ],
    });
  });
});
