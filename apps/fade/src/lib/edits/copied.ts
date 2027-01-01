import type { Graph, Layer, Step } from "./edit-graph";
import type { Author, PhotoEdits, Stamp } from "./edits";
import type { PhotoPart } from "./photo-parts";
import { Equal } from "effect";
import {
  filterSteps,
  isMasked,
  isSplit,
  layersIn,
  mapSteps,
  withNewIds,
} from "./edit-graph";
import {
  GlobalLayerId,
  globalLayerOf,
  isFilled,
  replaceDraft,
  unfilled,
} from "./edits";
import { stepOfPart, withoutPart } from "./photo-parts";

/** Taking the edits of one photo to others, as data. */

/** What goes along with the steps for the whole photo, which always do. */
export interface PasteOptions {
  /** The masked steps and the splits, in place of those the other photo has. */
  readonly overlays: boolean;
  readonly crop: boolean;
  readonly healing: boolean;
  readonly reshaping: boolean;
}

/** Those that suit another photo as it is. The rest is made for one. */
export const defaultPasteOptions: PasteOptions = {
  overlays: true,
  crop: false,
  healing: false,
  reshaping: false,
};

/** All of it, also what was made for the one photo. */
export const allPasteOptions: PasteOptions = {
  overlays: true,
  crop: true,
  healing: true,
  reshaping: true,
};

/** What is of one photo only, and what asks for it. */
const OwnParts = [
  ["crop", "crop"],
  ["heal", "healing"],
  ["reshape", "reshaping"],
] as const satisfies ReadonlyArray<readonly [PhotoPart, keyof PasteOptions]>;

const withoutOwn = (graph: Graph): Graph =>
  OwnParts.reduce((left, [part]) => withoutPart(left, part), graph);

const isOnlyFilled = (layer: Layer): boolean =>
  isFilled(layer) && Object.keys(unfilled(layer).modules).length === 0;

/** The steps as another photo can have them: what fills a part is of this one. */
const withoutFills = (graph: Graph): Graph =>
  mapSteps(
    filterSteps(graph, (step) => isSplit(step) || !isOnlyFilled(step)),
    (step) => (isSplit(step) ? step : unfilled(step)),
  );

const isForPhoto = (step: Step): boolean => !isSplit(step) && !isMasked(step);

const othersOf = (stack: Graph) =>
  stack.filter(({ id }) => id !== GlobalLayerId);

/** Two graphs that draw the same, whatever their steps are known by. */
const alike = (a: Graph, b: Graph) => {
  const unnamed = (graph: Graph) => withNewIds(graph, () => "");
  return Equal.equals(unnamed(a), unnamed(b));
};

/**
 * A new version of a photo with the edits of another. Its own edits stay in its
 * history. When it already looks that way, it is left as it was.
 */
export function pasteInto(
  edits: PhotoEdits,
  copied: Graph,
  options: PasteOptions,
  stamp: Stamp,
  author?: Author,
): PhotoEdits {
  const own = withoutOwn(edits.draft);
  const bare = withoutFills(withoutOwn(copied));
  /** These steps of the other photo, unless this one has the same already. */
  const taken = (isWanted: (step: Step) => boolean): Graph => {
    const before = othersOf(own).filter(isWanted);
    const after = othersOf(bare).filter(isWanted);
    return alike(before, after) ? before : withNewIds(after, stamp.id);
  };
  // Someone paid for what fills a part of this photo.
  const fills = options.overlays ? layersIn(own).filter(isFilled) : [];
  const steps = options.overlays
    ? taken(() => true)
    : [
        ...taken(isForPhoto),
        ...othersOf(own).filter((step) => !isForPhoto(step)),
      ];
  const parts = OwnParts.flatMap(([part, option]) => {
    const step = stepOfPart(
      options[option] ? copied : edits.draft,
      part,
      stamp.id,
    );
    if (!step) return [];
    return options[option] ? withNewIds([step], stamp.id) : [step];
  });
  const kept = fills.filter(
    ({ id }) => !layersIn(steps).some((one) => one.id === id),
  );
  const stack = [globalLayerOf(bare), ...steps, ...kept, ...parts];
  if (alike(stack, edits.draft)) return edits;
  return replaceDraft(edits, stack, "Paste edits", stamp, author);
}
