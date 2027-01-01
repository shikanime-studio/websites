import type { ReshapeStroke, Spot } from "@shikanime-studio/images";
import type { Graph, Layer } from "./edit-graph";
import type { PhotoEdits, Stamp } from "./edits";
import { crop, lens } from "@shikanime-studio/images";
import {
  filterSteps,
  isMasked,
  isSplit,
  layersIn,
  mapSteps,
} from "./edit-graph";
import { addStep, freeName, globalLayer, GlobalLayerId } from "./edits";

/**
 * What a photo has one of, whatever its other steps do: its crop, its lens, and
 * what is healed and bent in it. Each is a step of its own. Older edits have
 * them in the global overlay, which they leave once they change.
 */

type Settings = Layer["modules"][string];

interface PartValues {
  readonly crop: Settings;
  readonly lens: Settings;
  readonly heal: readonly Spot[];
  readonly reshape: readonly ReshapeStroke[];
}
export type PhotoPart = keyof PartValues;

interface PartRule<V> {
  /** What its step is called. */
  readonly name: string;
  readonly read: (layer: Layer) => V | undefined;
  readonly write: (layer: Layer, value: V) => Layer;
  /** The overlay without it. */
  readonly clear: (layer: Layer) => Layer;
}

const modulePart = (id: string, name: string): PartRule<Settings> => ({
  name,
  read: ({ modules }) => modules[id],
  write: (layer, value) => ({
    ...layer,
    modules: { ...layer.modules, [id]: value },
  }),
  clear: ({ modules: { [id]: _, ...modules }, ...layer }) => ({
    ...layer,
    modules,
  }),
});

const rules: { readonly [P in PhotoPart]: PartRule<PartValues[P]> } = {
  crop: modulePart(crop.id, crop.label),
  lens: modulePart(lens.id, lens.label),
  heal: {
    name: "Heal",
    read: ({ spots }) => spots,
    write: (layer, spots) => ({ ...layer, spots }),
    clear: ({ spots: _, ...layer }) => layer,
  },
  reshape: {
    name: "Shape",
    read: ({ reshape }) => reshape,
    write: (layer, reshape) => ({ ...layer, reshape }),
    clear: ({ reshape: _, ...layer }) => layer,
  },
};

const AllParts: readonly PhotoPart[] = [
  ...(["crop", "lens", "heal", "reshape"] as const),
];

/** Whether an overlay leaves the photo as it is. */
const doesNothing = (layer: Layer): boolean =>
  Object.keys(layer.modules).length === 0 &&
  layer.picture === undefined &&
  layer.spots === undefined &&
  layer.reshape === undefined;

/** Whether the photo looks the same with these steps as without any. */
export const changesNothing = (graph: Graph): boolean =>
  layersIn(filterSteps(graph, ({ visible }) => visible)).every(doesNothing);

/** Whether an overlay does nothing, and was not made to. */
const isBlank = (layer: Layer): boolean =>
  layer.id !== GlobalLayerId && !isMasked(layer) && doesNothing(layer);

const hasPart = (layer: Layer, part: PhotoPart): boolean =>
  rules[part].read(layer) !== undefined;

/** The overlay that has it. What is drawn goes by the first, too. */
export const holderOf = (graph: Graph, part: PhotoPart): Layer | undefined =>
  layersIn(graph).find((layer) => hasPart(layer, part));

export function partIn<P extends PhotoPart>(
  graph: Graph,
  part: P,
): PartValues[P] | undefined {
  const holder = holderOf(graph, part);
  return holder && rules[part].read(holder);
}

/** Whether all that an overlay has are such parts, which no mask limits. */
export function isPhotoPart(layer: Layer): boolean {
  const parts = AllParts.filter((part) => hasPart(layer, part));
  const rest = parts.reduce((left, part) => rules[part].clear(left), layer);
  return parts.length > 0 && isBlank(rest);
}

/** Older edits have the crop in a step that does more than that. */
export const isCropStep = (layer: Layer): boolean =>
  isPhotoPart(layer) && hasPart(layer, "crop");

/** The graph without it, and without a step that was only for it. */
export function withoutPart(graph: Graph, part: PhotoPart): Graph {
  const holders = layersIn(graph).filter((layer) => hasPart(layer, part));
  if (holders.length === 0) return graph;
  const emptied = new Set(
    holders
      .filter((layer) => isBlank(rules[part].clear(layer)))
      .map(({ id }) => id),
  );
  return mapSteps(
    filterSteps(graph, ({ id }) => !emptied.has(id)),
    (step) =>
      !isSplit(step) && hasPart(step, part) ? rules[part].clear(step) : step,
  );
}

/** A step with nothing but this part of a graph, if there is one. */
export function stepOfPart(
  graph: Graph,
  part: PhotoPart,
  newId: () => string,
): Layer | undefined {
  const holder = holderOf(graph, part);
  if (!holder) return undefined;
  if (isBlank(rules[part].clear(holder))) return holder;
  const { name } = rules[part];
  return copyPart(holder, { ...globalLayer, id: newId(), name }, part);
}

function copyPart<P extends PhotoPart>(from: Layer, to: Layer, part: P): Layer {
  const value = rules[part].read(from);
  const { visible } = from;
  return value === undefined
    ? to
    : { ...rules[part].write(to, value), visible };
}

/** Change it in its own step, which is added last if there is none yet. */
export function setPart<P extends PhotoPart>(
  edits: PhotoEdits,
  part: P,
  value: PartValues[P] | undefined,
  stamp: Stamp,
): PhotoEdits {
  const { draft } = edits;
  const rule = rules[part];
  const own = holderOf(draft, part);
  if (value === undefined) {
    return own ? { ...edits, draft: withoutPart(draft, part) } : edits;
  }
  if (own && own.id !== GlobalLayerId) {
    const change = (layer: Layer) => ({
      ...rule.write(layer, value),
      visible: true,
    });
    return {
      ...edits,
      draft: mapSteps(draft, (step) =>
        step.id === own.id && !isSplit(step) ? change(step) : step,
      ),
    };
  }
  const without = { ...edits, draft: withoutPart(draft, part) };
  const name = freeName(without.draft, rule.name);
  const step = { ...globalLayer, id: stamp.id(), name };
  return addStep(without, rule.write(step, value));
}
