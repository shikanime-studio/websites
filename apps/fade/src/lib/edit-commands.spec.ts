import type { DraftCommand, EditCommand } from "./edit-commands";
import type { PhotoEdits, Stamp } from "./edits";
import { Result, Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  EditCommandSchema,
  NotAllowed,
  NotFound,
  OutOfRange,
  run,
  runAll,
} from "./edit-commands";
import {
  commit,
  createEdits,
  GlobalLayerId,
  history,
  PhotoEditsSchema,
} from "./edits";
import { plugins } from "./plugins";

function stamps(): Stamp {
  let count = 0;
  return { id: () => `id-${count++}`, now: () => count };
}

/** An id that may be of something, and often is once a few exist. */
const id = fc.constantFrom(GlobalLayerId, "a", "b", "id-0", "id-1", "gone");
const mask = fc.constantFrom(
  { kind: "all" } as const,
  { kind: "brush", strokes: [], inverted: true } as const,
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
      kind: fc.constantFrom("linear" as const, "brush" as const),
      id: fc.constantFrom("a", "b"),
      name: fc.constantFrom("Sky", "Linear 1"),
      mask,
      after: id,
    },
    { requiredKeys: ["_tag", "kind"] },
  ),
  fc.record({
    _tag: fc.constant("patchLayer" as const),
    id,
    patch: fc.record(
      { opacity: fc.constantFrom(0, 0.5, 1.5), mask },
      { requiredKeys: [] },
    ),
  }),
  fc.record({ _tag: fc.constant("removeLayer" as const), id }),
  fc.record({ _tag: fc.constant("moveLayer" as const), id, after: id }),
);
const command: fc.Arbitrary<EditCommand> = fc.oneof(
  { weight: 4, arbitrary: draftCommand },
  fc.record({
    _tag: fc.constantFrom("restore" as const, "fork" as const),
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
  for (const key of ["id", "name"] as const) {
    expect(new Set(draft.map((layer) => layer[key])).size).toBe(draft.length);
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

  it("takes a value exactly when its slider does", async () => {
    await fc.assert(
      fc.property(setting, ({ module, param, value }) => {
        const stamp = stamps();
        const edits = createEdits(stamp);
        const layer = GlobalLayerId;
        const next = { _tag: "adjust", layer, module, param, value } as const;
        const { min, max } = plugins.find((p) => p.id === module)!.params[param]!;
        const result = run(edits, next, stamp);
        expect(Result.isSuccess(result)).toBe(value >= min && value <= max);
      }),
    );
  });

  it("moves an overlay, and leaves the others in their order", async () => {
    await fc.assert(
      fc.property(reached, fc.nat(9), fc.nat(9), ({ edits, stamp }, a, b) => {
        const { draft } = edits;
        fc.pre(draft.length > 1);
        const moved = draft[1 + (a % (draft.length - 1))]!;
        const rest = draft.filter((layer) => layer !== moved);
        const anchor = rest[b % rest.length]!;
        const next = { _tag: "moveLayer", id: moved.id, after: anchor.id };
        const after = Result.getOrThrow(
          run(edits, next as EditCommand, stamp),
        ).draft;
        expect(after[after.indexOf(anchor) + 1]).toBe(moved);
        expect(after.filter((layer) => layer !== moved)).toEqual(rest);
      }),
    );
  });

  it("says why not", () => {
    const stamp = stamps();
    const start = createEdits(stamp);
    const linear = { _tag: "addLayer", kind: "linear", id: "a" } as const;
    const edits = Result.getOrThrow(run(start, linear, stamp));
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
      [{ _tag: "removeLayer", id: GlobalLayerId }, NotAllowed],
      [{ ...linear, id: "b", after: "gone" }, NotFound],
      [{ _tag: "moveLayer", id: "a", after: "gone" }, NotFound],
      [{ _tag: "moveLayer", id: "a", after: "a" }, NotAllowed],
      [{ _tag: "moveLayer", id: GlobalLayerId, after: "a" }, NotAllowed],
      [{ _tag: "restore", version: "gone" }, NotFound],
      [{ _tag: "switchFork", fork: "gone" }, NotFound],
    ];
    for (const [next, refusal] of cases) {
      const result = run(edits, next, stamp);
      expect(Result.isFailure(result) && result.failure).toBeInstanceOf(refusal);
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
          draft.map(({ id: _, ...layer }) => layer);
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
        const undo = { _tag: "restore", version: before!.id } as const;
        const undone = Result.getOrThrow(run(after, undo, stamp));
        expect(undone.draft).toEqual(edits.draft);
        expect(after.versions).toHaveLength(
          commit(edits, stamp).versions.length + 1,
        );
      }),
    );
  });
});
