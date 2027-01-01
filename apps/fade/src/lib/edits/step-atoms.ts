import type { DraftCommand } from "./edit-commands";
import type { Branch, Graph, Step } from "./edit-graph";
import { Equal } from "effect";
import {
  keepAlive,
  make,
  withEquality,
  writable,
} from "effect/reactivity/Atom";
import { areaOf, hasArea } from "./areas";
import { FewestBranches, placeBeside, placesIn } from "./edit-graph";
import { GlobalLayerId, splitOf, systemStamp } from "./edits";
import {
  activeEditsAtom,
  editActionAtom,
  selectedLayerAtom,
  selectedNodeAtom,
  stackAtom,
} from "./edits-atoms";

/** The step whose name is being typed. */
export const renamedStepAtom = keepAlive(make<string | null>(null));

/** A point or a wheel of a module, by the parameter that it is named by. */
interface PointId {
  readonly module: string;
  readonly param: string;
}

/** The point whose name is being typed. */
export const renamedPointAtom = keepAlive(make<PointId | null>(null));

export type StepAction =
  /** Give the chosen overlay a branch beside it, or start two after it. */
  | { readonly _tag: "split" }
  | { readonly _tag: "earlier" }
  | { readonly _tag: "later" }
  /** An empty branch goes too. With one left, there is no split any more. */
  | { readonly _tag: "remove" };

type CommandsFor = (
  graph: Graph,
  node: Step | Branch,
  newId: () => string,
) => readonly DraftCommand[];

const isBranch = (node: Step | Branch): node is Branch => "steps" in node;

function removeBranchOf(graph: Graph, id: string): readonly DraftCommand[] {
  const split = splitOf(graph, id);
  if (!split) return [];
  const [first, ...more] = split.branches.filter((branch) => branch.id !== id);
  return more.length + 1 < FewestBranches
    ? [{ _tag: "joinSplit", id: split.id, branch: first!.id }]
    : [{ _tag: "removeBranch", id }];
}

/** Another place among the steps beside it, if there is one that way. */
const moveBy =
  (by: -1 | 1): CommandsFor =>
  (graph, node) => {
    const after = isBranch(node) ? undefined : placeBeside(graph, node.id, by);
    return after === undefined
      ? []
      : [{ _tag: "moveStep", id: node.id, after }];
  };

const commands: Readonly<Record<StepAction["_tag"], CommandsFor>> = {
  earlier: moveBy(-1),
  later: moveBy(1),
  remove: (graph, node) =>
    isBranch(node)
      ? removeBranchOf(graph, node.id)
      : [{ _tag: "removeStep", id: node.id }],
  split: (graph, node, newId) => {
    const { id } = node;
    const places = placesIn(graph);
    const isWrapped = "modules" in node && id !== GlobalLayerId;
    const after = isWrapped ? places[places.indexOf(id) - 1] : id;
    if (after === undefined) return [];
    const branches = [newId(), newId()] as const;
    const split = { _tag: "addSplit", after, branches } as const;
    const move = { _tag: "moveStep", id, after: branches[0] } as const;
    return isWrapped ? [split, move] : [split];
  },
};

/** The commands that do this to what is chosen; none if it can't be done. */
export function commandsFor(
  graph: Graph,
  node: Step | Branch,
  action: StepAction["_tag"],
  newId: () => string,
): readonly DraftCommand[] {
  // The global overlay stays where it is.
  return node.id === GlobalLayerId && action !== "split"
    ? []
    : commands[action](graph, node, newId);
}

/** What is chosen in the graph, without its settings. A branch has no name. */
export const chosenStepAtom = make((get) => {
  const node = get(selectedNodeAtom);
  return { id: node.id, name: isBranch(node) ? null : node.name };
}).pipe(withEquality(Equal.equals));

/** Where the chosen overlay works. None for a crop, which is of the photo. */
export const chosenAreaAtom = make((get) => {
  const layer = get(selectedLayerAtom);
  return layer && hasArea(layer) ? { id: layer.id, area: areaOf(layer) } : null;
}).pipe(withEquality(Equal.equals));

/**
 * What can be done to the chosen step, by doing it. The answer stays the same
 * while a slider moves.
 */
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
    const wanted = commandsFor(
      ctx.get(stackAtom),
      ctx.get(selectedNodeAtom),
      _tag,
      systemStamp.id,
    );
    for (const command of wanted) ctx.set(editActionAtom, command);
    // Moved beside the empty branch, which is what to fill next.
    const [split] = wanted;
    if (split?._tag === "addSplit" && wanted.length > 1) {
      ctx.set(editActionAtom, { _tag: "select", id: split.branches![1]! });
    }
  },
).pipe(withEquality(Equal.equals));
