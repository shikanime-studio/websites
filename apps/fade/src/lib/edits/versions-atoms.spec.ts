import type { Version } from "./edits";
import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { latestRun } from "../assistant/assistant-runs";
import { leftOutAtom } from "../plugins/switch-atoms";
import { commit, createEdits, history, systemStamp } from "./edits";
import { activeEditsAtom, editActionAtom } from "./edits-atoms";
import { titleOn } from "./marks";
import { chosenStepAtom, stepActionAtom } from "./step-atoms";
import { shownVersionsAtom } from "./versions-atoms";

function open() {
  const registry = makeRegistry();
  const edits = createEdits(systemStamp);
  registry.set(activeEditsAtom, { key: "photo", edits, saved: edits });
  const move = (value: number) =>
    registry.set(editActionAtom, {
      ...{ _tag: "adjust", module: "light", param: "exposure", value },
    });
  /** What happens once a slider rests, or an assistant is done. */
  const rest = (name?: string) => {
    const active = registry.get(activeEditsAtom)!;
    const saved = commit(active.edits, systemStamp);
    const versions = saved.versions.map((version): Version =>
      name !== undefined && !active.edits.versions.includes(version)
        ? { ...version, author: { kind: "assistant", name } }
        : version,
    );
    const edits = saved === active.edits ? saved : { ...saved, versions };
    registry.set(activeEditsAtom, { ...active, edits });
  };
  return { registry, move, rest };
}

const exposure = fc.integer({ min: -50, max: 50 }).map((value) => value / 10);
const drag = fc.record({
  values: fc.array(exposure, { minLength: 1, maxLength: 8 }),
  author: fc.option(fc.string({ minLength: 1 }), { nil: undefined }),
});

describe("shownVersionsAtom", () => {
  it("has every version, and what an assistant did last", async () => {
    await fc.assert(
      fc.property(fc.array(drag, { maxLength: 8 }), (drags) => {
        const { registry, move, rest } = open();
        const agree = () => {
          const { edits } = registry.get(activeEditsAtom)!;
          const shown = registry.get(shownVersionsAtom)!;
          expect(history(shown.edits)).toEqual(history(edits));
          expect(shown.run).toEqual(latestRun(edits));
        };
        registry.subscribe(shownVersionsAtom, () => {});
        for (const { values, author } of drags) {
          for (const value of values) {
            move(value);
            agree();
          }
          rest(author);
          agree();
        }
      }),
    );
  });

  it("has what is not a version yet on top, once it rests, by the id it gets", async () => {
    await fc.assert(
      fc.property(fc.uniqueArray(exposure, { minLength: 2 }), (values) => {
        const { registry, move } = open();
        registry.subscribe(shownVersionsAtom, () => {});
        const listed = () => history(registry.get(shownVersionsAtom)!.edits);
        let id: string | undefined;
        for (const value of values.filter((one) => one !== 0)) {
          move(value);
          const active = registry.get(activeEditsAtom)!;
          registry.set(activeEditsAtom, { ...active, saved: active.edits });
          expect(listed()).toHaveLength(2);
          id ??= listed()[0]!.id;
          expect(listed()[0]).toMatchObject({ id, stack: active.edits.draft });
          expect(active.edits.versions).toHaveLength(1);
        }
        if (id === undefined) return;
        // To see it changes nothing. To name it makes it a version.
        registry.set(editActionAtom, { _tag: "showVersion", version: id });
        expect(registry.get(activeEditsAtom)!.edits.versions).toHaveLength(1);
        registry.set(editActionAtom, { _tag: "title", version: id, text: "a" });
        const { edits } = registry.get(activeEditsAtom)!;
        expect(edits.versions.at(-1)!.id).toBe(id);
        expect(titleOn(edits, id)).toBe("a");
        expect(listed()).toHaveLength(2);
      }),
    );
  });

  it("is nothing until the edits of the photo have loaded", () => {
    expect(makeRegistry().get(shownVersionsAtom)).toBeNull();
  });
});

describe("a slider that moves", () => {
  it("changes nothing around its step, however many versions there are", async () => {
    await fc.assert(
      fc.property(
        fc.array(exposure, { maxLength: 8 }),
        // Back where it began, it takes its step away.
        fc.array(
          exposure.filter((value) => value !== 0),
          { minLength: 1, maxLength: 20 },
        ),
        (before, values) => {
          const { registry, move, rest } = open();
          for (const value of before) {
            move(value);
            rest();
          }
          move(values[0]!);
          const told: string[] = [];
          const around = {
            shownVersionsAtom,
            stepActionAtom,
            chosenStepAtom,
            leftOutAtom,
          };
          for (const [name, atom] of Object.entries(around)) {
            registry.subscribe<unknown>(atom, () => told.push(name));
          }
          for (const value of values) move(value);
          expect(told).toEqual([]);
        },
      ),
    );
  });
});
