import type { FnContext } from "effect/reactivity/Atom";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { Graph } from "../edits/edit-graph";
import type { ExportProgress } from "../export/export-each";
import type { FileItem } from "../photos/fs";
import type { Series } from "../scenes/series";
import type { MatchPart, Places } from "./match";
import type { Findings } from "./shoot";
import { crop } from "@shikanime-studio/images";
import { Data, Effect } from "effect";
import { keepAlive, make, writable } from "effect/reactivity/Atom";
import { getResult, mount } from "effect/reactivity/AtomRegistry";
import { PAGE_POLICY } from "../config";
import { withoutPeople } from "../crop/autocrop";
import { drawnGraph, isSplit, mapSteps } from "../edits/edit-graph";
import { editsRuntime } from "../edits/edit-session";
import { createEdits, systemStamp } from "../edits/edits";
import { changeAll, settleEdits } from "../edits/together-atoms";
import { editsOfPhoto } from "../export/draw-photo";
import { foundPeopleAtom } from "../people/people-atoms";
import { chosenFilesAtom, isPhoto } from "../photos/chosen-atoms";
import { editsKeyOf } from "../photos/fs";
import { selectedItemAtom } from "../photos/gallery-atoms";
import { openPhotoAtom } from "../photos/photo-atoms";
import { peopleFinderAtom } from "../plugins/plugin-atoms";
import { pictureOf } from "../retouch/picture";
import { sceneOfAtom, showsScenesAtom } from "../scenes/scene-atoms";
import { inCommon } from "../scenes/scenes";
import { seriesOf } from "../scenes/series";
import { knownAtom, verdictsAtom } from "./findings-atoms";
import { layersOf } from "./likeness";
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

/** What is found for several photos, and which of them it was found for. */
interface FoundFor<A> {
  /** By the key that their edits are kept under. */
  readonly found: ReadonlyMap<string, A>;
  readonly items: readonly FileItem[];
}

/** Nobody was found, so nothing is known to be behind them. */
class NoBackdrop extends Data.TaggedError("NoBackdrop") {}

/** As the camera framed it: people are found in the photo as it was taken. */
const uncropped = (graph: Graph): Graph =>
  mapSteps(graph, (step) => {
    if (isSplit(step)) return step;
    const { [crop.id]: _, ...modules } = step.modules;
    return { ...step, modules };
  });

/** Opens a photo with its edits, to look at it with sliders elsewhere. */
const openToMatch = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  item: FileItem,
  part: MatchPart,
) {
  const key = yield* editsKeyOf(item);
  const edits = yield* editsOfPhoto(registry, key);
  const graph = (edits ?? createEdits(systemStamp)).draft;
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
const findMatches = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  lead: FileItem,
  targets: readonly FileItem[],
  part: MatchPart,
  onProgress: (at: number) => void,
) {
  const wanted = yield* openToMatch(registry, lead, part).pipe(
    Effect.flatMap(({ start, drawn }) => drawn(start)),
    Effect.scoped,
  );
  const found = new Map<string, Places>();
  const items: FileItem[] = [];
  for (const [index, item] of targets.entries()) {
    onProgress(index + 1);
    yield* openToMatch(registry, item, part).pipe(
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

const countOf = (series: readonly Series<FileItem>[]): number =>
  series.reduce((sum, { others }) => sum + others.length, 0);

/** The same for several series. One that fails keeps no other from it. */
const findSeries = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  series: readonly Series<FileItem>[],
  part: MatchPart,
  onProgress: (progress: ExportProgress) => void,
) {
  const of = countOf(series);
  const found = new Map<string, Places>();
  const items: FileItem[] = [];
  let done = 0;
  for (const { lead, others } of series) {
    const start = done;
    const one = yield* findMatches(registry, lead, others, part, (at) =>
      onProgress({ at: start + at, of }),
    ).pipe(
      Effect.catch((error) =>
        Effect.as(Effect.logError("Could not match a photo:", error), null),
      ),
    );
    for (const [key, places] of one?.found ?? []) found.set(key, places);
    items.push(...(one?.items ?? []));
    done += others.length;
  }
  return { found, items } satisfies FoundFor<Places>;
});

/**
 * Whether photos show the same place, whoever moves in front of it. Of those that
 * nobody looked at, only their scene is known.
 */
const lookAlike = (known: ReadonlyMap<string, Findings>) => {
  const { scenes: limits } = PAGE_POLICY;
  return (a: FileItem, b: FileItem): boolean => {
    const [one, other] = [known.get(a.key), known.get(b.key)];
    if (!one || !other) return true;
    const looks = [layersOf(one.look), layersOf(other.look)] as const;
    return inCommon(...looks, limits) >= limits.alike;
  };
};

/**
 * The chosen photos all go by the one on screen. While the photos are shown by
 * scene, each scene has one of its own instead.
 */
const seriesToMatch = (
  registry: AtomRegistry,
  shown: FileItem,
  others: readonly FileItem[],
): readonly Series<FileItem>[] => {
  if (!registry.get(showsScenesAtom)) return [{ lead: shown, others }];
  const scenes = registry.get(sceneOfAtom);
  const verdicts = registry.get(verdictsAtom);
  return seriesOf([shown, ...others], {
    sceneOf: ({ key }) => scenes.get(key),
    areAlike: lookAlike(registry.get(knownAtom)),
    qualityOf: ({ key }) => verdicts.get(key)?.quality,
    shown,
  });
};

/**
 * Makes the chosen photos look like the one on screen, as one change.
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
        const series = seriesToMatch(registry, shown, targets);
        // Without a single one, none of them had another to go by.
        const of = countOf(series) || targets.length;
        const { found, items } = yield* findSeries(
          registry,
          series,
          part,
          (progress) => registry.set(matchProgressAtom, progress),
        );
        const { failed } = yield* changeAll(
          items,
          (edits, key) => {
            const places = found.get(key);
            return places ? moveTo(edits, places, part, systemStamp) : edits;
          },
          registry,
          of,
        );
        const matched = items.length - failed;
        return { matched, failed: of - matched };
      },
      (effect, _, { registry }) =>
        Effect.ensuring(
          effect,
          Effect.sync(() => registry.set(matchProgressAtom, null)),
        ),
    ),
  ),
);
