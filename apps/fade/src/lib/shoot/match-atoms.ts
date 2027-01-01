import type { FnContext } from "effect/reactivity/Atom";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { FoundFor } from "../crop/autocrop-atoms";
import type { Graph } from "../edits/edit-graph";
import type { PhotoEdits } from "../edits/edits";
import type { ExportProgress } from "../export/export-each";
import type { FileItem } from "../photos/fs";
import type { MatchPart, Places } from "./match";
import { crop } from "@shikanime-studio/images";
import { Data, Effect } from "effect";
import { keepAlive, make, writable } from "effect/reactivity/Atom";
import { getResult, mount } from "effect/reactivity/AtomRegistry";
import { PAGE_POLICY } from "../config";
import { withoutPeople } from "../crop/autocrop";
import { drawnGraph, isSplit, mapSteps } from "../edits/edit-graph";
import { editsRuntime } from "../edits/edit-session";
import { createEdits, systemStamp } from "../edits/edits";
import {
  changeAll,
  settleEdits,
  sharedResultAtom,
} from "../edits/together-atoms";
import { editsOfPhoto } from "../export/draw-photo";
import { foundPeopleAtom } from "../people/people-atoms";
import { chosenFilesAtom, isPhoto } from "../photos/chosen-atoms";
import { editsKeyOf } from "../photos/fs";
import { selectedItemAtom } from "../photos/gallery-atoms";
import { openPhotoAtom } from "../photos/photo-atoms";
import { peopleFinderAtom } from "../plugins/plugin-atoms";
import { pictureOf } from "../retouch/picture";
import { lightOf, matchLight, moveTo, placesOf, withPlaces } from "./match";

/** Of a step that is only drawn, and never kept. */
const MatchStepId = "match";

/** The photos that take the colors of the one on screen: the others chosen. */
export const matchTargetsAtom = make((get): readonly FileItem[] => {
  const shown = get(selectedItemAtom);
  return get(chosenFilesAtom).filter(
    (item) => isPhoto(item) && item.name !== shown?.name,
  );
});

export const matchProgressAtom = keepAlive(make<ExportProgress | null>(null));

/** What is made to look alike. Only all of it, where nothing finds people. */
const chosenPartAtom = keepAlive(make<MatchPart>("whole"));
export const matchPartAtom = writable(
  (get): MatchPart =>
    get(peopleFinderAtom) === null ? "whole" : get(chosenPartAtom),
  (ctx, part: MatchPart) => ctx.set(chosenPartAtom, part),
);

/** Nobody was found, so nothing is known to be behind them. */
class NoBackdrop extends Data.TaggedError("NoBackdrop") {}

/** As the camera framed it: people are found in the photo as it was taken. */
const uncropped = (graph: Graph): Graph =>
  mapSteps(graph, (step) => {
    if (isSplit(step)) return step;
    const { [crop.id]: _, ...modules } = step.modules;
    return { ...step, modules };
  });

export interface HowToMatch {
  readonly part: MatchPart;
  /** What is about to be done to each of them, and isn't saved yet. */
  readonly before?: (edits: PhotoEdits, key: string) => PhotoEdits;
}

/** Opens a photo with its edits, to look at it with sliders elsewhere. */
const openToMatch = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  item: FileItem,
  { part, before = (edits) => edits }: HowToMatch,
) {
  const key = yield* editsKeyOf(item);
  const edits = yield* editsOfPhoto(registry, key);
  const graph = before(edits ?? createEdits(systemStamp), key).draft;
  const opened = openPhotoAtom(item);
  yield* mount(registry, opened);
  const { photo } = yield* getResult(registry, opened);
  const isWhole = part === "whole";
  const people = isWhole
    ? null
    : yield* getResult(registry, foundPeopleAtom(item));
  const drawn = Effect.fnUntraced(function* (places: Places) {
    const moved = withPlaces(graph, places, part, () => MatchStepId);
    const { bitmap } = yield* photo.render({
      overlays: drawnGraph(isWhole ? moved : uncropped(moved)),
      options: { longEdge: PAGE_POLICY.edge.light },
    });
    const picture = pictureOf(bitmap);
    bitmap.close();
    return lightOf(withoutPeople(picture, people));
  });
  const hasPart = isWhole || (people?.count ?? 0) > 0;
  return { key, start: placesOf(graph, part), drawn, hasPart };
});

/** Finds how these photos get the colors of `lead`, and changes none. */
export const findMatches = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  lead: FileItem,
  targets: readonly FileItem[],
  how: HowToMatch,
  onProgress: (at: number) => void,
) {
  const wanted = yield* openToMatch(registry, lead, how).pipe(
    Effect.flatMap(({ start, drawn }) => drawn(start)),
    Effect.scoped,
  );
  const found = new Map<string, Places>();
  const items: FileItem[] = [];
  for (const [index, item] of targets.entries()) {
    onProgress(index + 1);
    yield* openToMatch(registry, item, how).pipe(
      Effect.filterOrFail(
        ({ hasPart }) => hasPart,
        () => new NoBackdrop(),
      ),
      Effect.flatMap(({ key, start, drawn }) =>
        Effect.map(matchLight(start, wanted, drawn), (places) => {
          found.set(key, places);
          items.push(item);
        }),
      ),
      Effect.scoped,
      Effect.catch((error) =>
        Effect.logError("Could not match a photo:", error),
      ),
    );
  }
  return { found, items } satisfies FoundFor<Places>;
});

/**
 * Gives the other chosen photos the colors of the one on screen, as one change.
 * Nothing changes when it is stopped before the last.
 */
export const matchAtom = keepAlive(
  editsRuntime.fn(
    Effect.fnUntraced(
      function* (wanted: MatchPart | void, get: FnContext) {
        const { registry } = get;
        const shown = registry.get(selectedItemAtom);
        const targets = registry.get(matchTargetsAtom);
        if (!shown || targets.length === 0) return { matched: 0, failed: 0 };
        const part = wanted ?? registry.get(matchPartAtom);
        yield* settleEdits(registry);
        const { found, items } = yield* findMatches(
          registry,
          shown,
          targets,
          { part },
          (at) => registry.set(matchProgressAtom, { at, of: targets.length }),
        );
        const { failed } = yield* changeAll(
          items,
          (edits, key) => {
            const places = found.get(key);
            return places ? moveTo(edits, places, part, systemStamp) : edits;
          },
          registry,
          targets.length,
        );
        const matched = items.length - failed;
        return { matched, failed: targets.length - matched };
      },
      (effect, _, { registry }) =>
        effect.pipe(
          Effect.tapError(() =>
            Effect.sync(() => {
              const of = registry.get(matchTargetsAtom).length;
              registry.set(sharedResultAtom, { kind: "changed", count: 0, of });
            }),
          ),
          Effect.ensuring(
            Effect.sync(() => registry.set(matchProgressAtom, null)),
          ),
        ),
    ),
  ),
);
