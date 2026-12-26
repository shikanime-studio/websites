import type { StepAction } from "./step-atoms";
import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { isSplit, nodeOf, placesIn, stepsIn } from "./edit-graph";
import { createEdits, GlobalLayerId, systemStamp } from "./edits";
import {
  activeEditsAtom,
  editActionAtom,
  selectedNodeAtom,
  stackAtom,
} from "./edits-atoms";
import { stepActionAtom } from "./step-atoms";

function open() {
  const registry = makeRegistry();
  const edits = createEdits(systemStamp);
  registry.set(activeEditsAtom, { key: "photo", edits, saved: edits });
  const act = (_tag: StepAction["_tag"]) =>
    registry.set(stepActionAtom, { _tag });
  const add = () =>
    registry.set(editActionAtom, {
      ...{ _tag: "addLayer", kind: "radial" },
      after: registry.get(selectedNodeAtom).id,
    });
  const select = (id: string) =>
    registry.set(editActionAtom, { _tag: "select", id });
  return { registry, act, add, select };
}

const actions = ["split", "earlier", "later", "remove"] as const;

describe("stepActionAtom", () => {
  it("does what it says it can, and always leaves something chosen", async () => {
    const step = fc.tuple(fc.constantFrom("add", ...actions), fc.nat());
    await fc.assert(
      fc.property(fc.array(step, { maxLength: 30 }), (list) => {
        const { registry, act, add, select } = open();
        for (const [action, index] of list) {
          const graph = registry.get(stackAtom);
          const nodes = placesIn(graph).filter((id) => nodeOf(graph, id));
          select(nodes[index % nodes.length]!);
          if (action === "add") {
            add();
          } else {
            const can = registry.get(stepActionAtom)[action];
            act(action);
            expect(registry.get(stackAtom) !== graph).toBe(can);
          }
          const now = registry.get(stackAtom);
          const { id } = registry.get(selectedNodeAtom);
          expect(nodeOf(now, id)).toBeDefined();
          expect(now[0]!.id).toBe(GlobalLayerId);
          for (const one of stepsIn(now).filter(isSplit)) {
            expect(one.branches.length).toBeGreaterThanOrEqual(2);
          }
        }
      }),
    );
  });

  it("splits around an overlay, and joins again once a branch is removed", () => {
    const { registry, act, add } = open();
    add();
    const before = registry.get(stackAtom);
    act("split");
    const split = registry.get(stackAtom)[1]!;
    expect(isSplit(split) && split.branches.map(({ steps }) => steps)).toEqual([
      [before[1]],
      [],
    ]);
    // The empty branch is chosen, and can be filled or removed.
    act("remove");
    expect(registry.get(stackAtom)).toEqual(before);
    expect(registry.get(selectedNodeAtom)).toEqual(before[1]);
  });
});
