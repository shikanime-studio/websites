import type { EditCommand } from "./edit-commands";
import type { PhotoEdits } from "./edits";
import { Equal, Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { run } from "./edit-commands";
import {
  commit,
  createEdits,
  GlobalLayerId,
  onOwnLine,
  systemStamp,
} from "./edits";
import { canGo, follow, go, startTrail } from "./trail";

const pick = fc.nat(99);
const deed = fc.oneof(
  fc.record({
    kind: fc.constant("move"),
    value: fc.integer({ min: 1, max: 40 }),
  }),
  fc.record({ kind: fc.constantFrom("commit"), value: pick }),
  fc.record({ kind: fc.constantFrom("show", "fork", "switch"), value: pick }),
);
type Deed = typeof deed extends fc.Arbitrary<infer A> ? A : never;

function toCommand({ kind, value }: Deed, edits: PhotoEdits): EditCommand {
  const version = edits.versions[value % edits.versions.length]!.id;
  switch (kind) {
    case "move":
      return {
        ...{ _tag: "adjust", layer: GlobalLayerId, module: "light" },
        ...{ param: "exposure", value: value / 10 },
      };
    case "show":
      return { _tag: "showVersion", version };
    case "fork":
      return { _tag: "fork", version };
    case "switch":
      return {
        _tag: "switchFork",
        fork: edits.forks[value % edits.forks.length]!.id,
      };
    default:
      return { _tag: "commit" };
  }
}

/** Does it, and lets it rest. */
const after = (edits: PhotoEdits, one: Deed): PhotoEdits =>
  onOwnLine(
    Result.getOrThrow(run(edits, toCommand(one, edits), systemStamp)),
    systemStamp,
  );

const deeds = fc.array(deed, { maxLength: 15 });
const seen = ({ fork, shown, draft }: PhotoEdits) => ({ fork, shown, draft });

describe("a trail", () => {
  it("goes back through all that was done, and forth again to where it was", async () => {
    await fc.assert(
      fc.property(deeds, (list) => {
        let edits = createEdits(systemStamp);
        let trail = startTrail(edits);
        const places = [seen(edits)];
        for (const one of list) {
          edits = after(edits, one);
          trail = follow(trail, edits);
          if (!Equal.equals(places.at(-1), seen(edits))) {
            places.push(seen(edits));
          }
        }
        for (const way of ["back", "forth"] as const) {
          const expected = way === "back" ? [...places].reverse() : places;
          for (const place of expected.slice(1)) {
            const gone = go(trail, edits, way, systemStamp)!;
            const known = new Set(gone.edits.versions);
            // No version is ever lost on the way.
            expect(edits.versions.every((one) => known.has(one))).toBe(true);
            ({ trail, edits } = gone);
            expect(seen(edits)).toEqual(place);
          }
          expect(canGo(trail, way)).toBe(false);
          expect(go(trail, edits, way, systemStamp)).toBeNull();
        }
      }),
    );
  });

  it("is there again after a reload, and adds no version by itself", async () => {
    await fc.assert(
      fc.property(fc.array(fc.integer({ min: 1, max: 40 })), (values) => {
        const edits = values.reduce(
          (before, value) =>
            commit(after(before, { kind: "move", value }), systemStamp),
          createEdits(systemStamp),
        );
        let [trail, now] = [startTrail(edits), edits];
        for (const { stack } of [...edits.versions].reverse().slice(1)) {
          const gone = go(trail, now, "back", systemStamp)!;
          [trail, now] = [gone.trail, gone.edits];
          expect(now.draft).toEqual(stack);
          expect(now.versions).toBe(edits.versions);
          expect(now.forks).toBe(edits.forks);
        }
        expect(canGo(trail, "back")).toBe(false);
      }),
    );
  });

  it("can still redo once a pause made a version of what undo went back to", async () => {
    await fc.assert(
      fc.property(
        fc.uniqueArray(fc.integer({ min: 1, max: 40 }), {
          minLength: 2,
          maxLength: 2,
        }),
        ([a, b]) => {
          const move = (edits: PhotoEdits, value: number) =>
            after(edits, { kind: "move", value });
          const first = move(createEdits(systemStamp), a!);
          const second = move(first, b!);
          const trail = follow(startTrail(first), second);
          const back = go(trail, second, "back", systemStamp)!;
          const rested = commit(back.edits, systemStamp);
          const version = rested.versions.at(-1)!;
          expect(version.stack).toEqual(first.draft);
          const forth = go(
            follow(back.trail, rested),
            rested,
            "forth",
            systemStamp,
          )!;
          expect(forth.edits.draft).toEqual(second.draft);
          // The version stays, and what was redone goes on from it.
          expect(forth.edits.versions).toContain(version);
          expect(
            commit(forth.edits, systemStamp).versions.at(-1),
          ).toMatchObject({ parent: version.id, stack: second.draft });
        },
      ),
    );
  });

  it("has nothing to redo once something else was done", async () => {
    await fc.assert(
      fc.property(
        fc.uniqueArray(fc.integer({ min: 1, max: 40 }), {
          minLength: 3,
          maxLength: 3,
        }),
        ([a, b, c]) => {
          const first = after(createEdits(systemStamp), {
            kind: "move",
            value: a!,
          });
          const second = after(first, { kind: "move", value: b! });
          const trail = follow(startTrail(first), second);
          const gone = go(trail, second, "back", systemStamp)!;
          expect(canGo(gone.trail, "forth")).toBe(true);
          const other = after(gone.edits, { kind: "move", value: c! });
          expect(canGo(follow(gone.trail, other), "forth")).toBe(false);
        },
      ),
    );
  });
});
