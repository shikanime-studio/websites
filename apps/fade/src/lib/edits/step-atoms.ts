import type { DraftCommand } from "./edit-commands";
import type { Branch, Graph, Step } from "./edit-graph";
import { writable } from "effect/reactivity/Atom";
import { FewestBranches, placeBeside, placesIn } from "./edit-graph";
import { GlobalLayerId, splitOf, systemStamp } from "./edits";
import {
  activeEditsAtom,
  editActionAtom,
  selectedNodeAtom,
  stackAtom,
} from "./edits-atoms";

export type StepAction =
  /** Give the chosen overlay a branch beside it, or start two after it. */
  | { readonly _tag: "split" }
  | { readonly _tag: "earlier" }
  | { readonly _tag: "later" }
  /** An empty branch goes too. With one left, there is no split any more. */
  | { readonly _tag: "remove" };

/** The commands that do this to what is chosen; none if it can't be done. */
export function commandsFor(
  graph: Graph,
  node: Step | Branch,
  action: StepAction["_tag"],
  newId: () => string,
): readonly DraftCommand[] {
  const { id } = node;
  if (action === "remove") {
    if (id === GlobalLayerId) return [];
    if (!("steps" in node)) return [{ _tag: "removeStep", id }];
    const split = splitOf(graph, id);
    if (!split) return [];
    const others = split.branches.filter((branch) => branch.id !== id);
    return others.length < FewestBranches
      ? [{ _tag: "joinSplit", id: split.id, branch: others[0]!.id }]
      : [{ _tag: "removeBranch", id }];
  }
  if (action === "split") {
    const places = placesIn(graph);
    const isWrapped = "modules" in node && id !== GlobalLayerId;
    const after = isWrapped ? places[places.indexOf(id) - 1] : id;
    if (after === undefined) return [];
    const branches = [newId(), newId()] as const;
    const split = { _tag: "addSplit", after, branches } as const;
    return isWrapped
      ? [split, { _tag: "moveStep", id, after: branches[0] }]
      : [split];
  }
  if ("steps" in node || id === GlobalLayerId) return [];
  const after = placeBeside(graph, id, action === "earlier" ? -1 : 1);
  return after === undefined ? [] : [{ _tag: "moveStep", id, after }];
}

/** What can be done to the chosen step, by doing it. */
export const stepActionAtom = writable(
  (get): Readonly<Record<StepAction["_tag"], boolean>> => {
    const [graph, node] = [get(stackAtom), get(selectedNodeAtom)];
    const can = (action: StepAction["_tag"]) =>
      get(activeEditsAtom) !== null &&
      commandsFor(graph, node, action, String).length > 0;
    return {
      split: can("split"),
      earlier: can("earlier"),
      later: can("later"),
      remove: can("remove"),
    };
  },
  (ctx, { _tag }: StepAction) => {
    const commands = commandsFor(
      ctx.get(stackAtom),
      ctx.get(selectedNodeAtom),
      _tag,
      systemStamp.id,
    );
    for (const command of commands) ctx.set(editActionAtom, command);
    // Moved beside the empty branch, which is what to fill next.
    const [split] = commands;
    if (split?._tag === "addSplit" && commands.length > 1) {
      ctx.set(editActionAtom, { _tag: "select", id: split.branches![1]! });
    }
  },
);
