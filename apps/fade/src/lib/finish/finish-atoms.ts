import type { FnContext } from "effect/reactivity/Atom";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { FoundFor } from "../crop/autocrop-atoms";
import type { PhotoEdits } from "../edits/edits";
import type { ExportProgress } from "../export/export-each";
import type { FileItem } from "../photos/fs";
import type { Places } from "../shoot/match";
import type { Findings } from "../shoot/shoot";
import type { Finish, FinishPart } from "./finish";
import type { Change } from "./finish-changes";
import { Effect, Stream } from "effect";
import { keepAlive, make, writable } from "effect/reactivity/Atom";
import { getResult, toStream } from "effect/reactivity/AtomRegistry";
import { arrivedAtom } from "../camera/arrival";
import { PAGE_POLICY } from "../config";
import { cropTo, findCrops } from "../crop/autocrop-atoms";
import { editsRuntime } from "../edits/edit-session";
import { systemStamp } from "../edits/edits";
import { changeAll, settleEdits } from "../edits/together-atoms";
import { chooseFolder } from "../export/export";
import {
  exportProgressAtom,
  saveInto,
  usedOptionsAtom,
} from "../export/export-atoms";
import { shownFilesAtom } from "../library/shown-atoms";
import {
  chooseFilesAtom,
  chosenFilesAtom,
  isPhoto,
} from "../photos/chosen-atoms";
import { selectedItemAtom } from "../photos/gallery-atoms";
import { galleryAtom } from "../photos/photo-atoms";
import { presetListAtom } from "../presets/preset-atoms";
import { isSamePlace } from "../projects/place";
import { sceneOfAtom } from "../scenes/scene-atoms";
import { inCommon } from "../scenes/scenes";
import { settingActionAtom, settingsAtom } from "../settings";
import { knownAtom } from "../shoot/findings-atoms";
import { layersOf } from "../shoot/likeness";
import { moveTo } from "../shoot/match";
import { findMatches, matchPartAtom } from "../shoot/match-atoms";
import { checkLayer, checkPhotos } from "../shoot/shoot-atoms";
import { ShootJudge } from "../shoot/shoot-judge";
import { openPlaceAtom } from "../ui-atoms";
import { isWatchingAtom } from "../watch/watch-atoms";
import { seriesOf, usualFinish } from "./finish";
import { asOne, giving, inTurn } from "./finish-changes";

/** Takes a shoot from the camera to finished files, as one change. */

/** What is done to it. It is kept for the next shoot. */
export const wantedFinishAtom = writable(
  (get): Finish => {
    const wanted = get(settingsAtom).finish ?? usualFinish;
    // It may have been removed since.
    const has = get(presetListAtom).some(({ id }) => id === wanted.preset);
    return has ? wanted : { ...wanted, preset: null };
  },
  (ctx, value: Finish) =>
    ctx.set(settingActionAtom, { _tag: "set", id: "finish", value }),
);

/** The photos that are chosen, or else all that are shown. */
export const finishTargetsAtom = make((get): readonly FileItem[] => {
  const chosen = get(chosenFilesAtom);
  return (chosen.length > 1 ? chosen : get(shownFilesAtom)).filter(isPhoto);
});

interface PartProgress extends ExportProgress {
  readonly part: FinishPart;
}
const partProgressAtom = keepAlive(make<PartProgress | null>(null));
/** Which part it is at, and which photo. Exporting says so itself. */
export const finishProgressAtom = make((get): PartProgress | null => {
  const part = get(partProgressAtom);
  const exported = get(exportProgressAtom);
  return part?.part === "export" && exported ? { ...part, ...exported } : part;
});

/** What a part does to the photos, before any of it is saved. */
interface Plan {
  /** By the key of the edits of a photo. */
  readonly changeOf: (key: string) => Change;
  /** Photos that the part could not be done to. */
  readonly missing: readonly FileItem[];
}

/** One for each photo that something was found for. */
function planOf<A>(
  asked: readonly FileItem[],
  { found, items }: FoundFor<A>,
  change: (one: A) => Change,
): Plan {
  const has = new Set(items);
  return {
    changeOf: (key) => {
      const one = found.get(key);
      return one === undefined ? inTurn([]) : change(one);
    },
    missing: asked.filter((item) => !has.has(item)),
  };
}

const together = (plans: readonly Plan[]): Plan => ({
  changeOf: (key) => inTurn(plans.map(({ changeOf }) => changeOf(key))),
  missing: [...new Set(plans.flatMap(({ missing }) => missing))],
});

type Show = (part: FinishPart) => (progress: ExportProgress) => void;

/** Checks the photos, and says which are worth it and how good each is. */
const judge = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  items: readonly FileItem[],
  show: Show,
) {
  yield* checkPhotos(registry, items, show("check"));
  const known = registry.get(knownAtom);
  const { sort } = yield* ShootJudge;
  const { best, quality } = yield* sort(items.map(({ key }) => known.get(key)));
  return {
    best: best.map((index) => items[index]!),
    quality: new Map(items.map((item, index) => [item, quality[index]])),
  };
});

/** Whether photos show the same place, whoever moves in front of it. */
const lookAlike = (known: ReadonlyMap<string, Findings>) => {
  const { scenes: limits } = PAGE_POLICY;
  return (a: FileItem, b: FileItem): boolean => {
    const [one, other] = [known.get(a.key), known.get(b.key)];
    if (!one || !other) return false;
    const looks = [layersOf(one.look), layersOf(other.look)] as const;
    return inCommon(...looks, limits) >= limits.alike;
  };
};

/** Finds how the photos of each scene get the colors of one of them. */
const planMatches = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  items: readonly FileItem[],
  quality: ReadonlyMap<FileItem, number | undefined>,
  before: Plan,
  show: Show,
) {
  const scenes = registry.get(sceneOfAtom);
  const part = registry.get(matchPartAtom);
  const series = seriesOf(items, {
    sceneOf: ({ key }) => scenes.get(key),
    areAlike: lookAlike(registry.get(knownAtom)),
    qualityOf: (item) => quality.get(item),
    shown: registry.get(selectedItemAtom),
  });
  const of = series.reduce((sum, { others }) => sum + others.length, 0);
  const how = {
    part,
    before: (edits: PhotoEdits, key: string) => before.changeOf(key)(edits),
  };
  let done = 0;
  const plans: Plan[] = [];
  for (const { lead, others } of series) {
    const start = done;
    const found = yield* findMatches(registry, lead, others, how, (at) =>
      show("match")({ at: start + at, of }),
    ).pipe(
      // Other scenes can go on without this one.
      Effect.catch((error) =>
        Effect.as(Effect.logError("Could not match a photo:", error), {
          found: new Map<string, Places>(),
          items: [],
        }),
      ),
    );
    plans.push(
      planOf(
        others,
        found,
        (places) => (edits) => moveTo(edits, places, part, systemStamp),
      ),
    );
    done += others.length;
  }
  return together(plans);
});

/** What a photo gets by itself, whatever the others show. */
const planEach = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  items: readonly FileItem[],
  onCrop: (progress: ExportProgress) => void,
) {
  const wanted = registry.get(wantedFinishAtom);
  const plans: Plan[] = [];
  const preset = registry
    .get(presetListAtom)
    .find(({ id }) => id === wanted.preset);
  if (preset) {
    plans.push({ changeOf: () => giving(preset, systemStamp), missing: [] });
  }
  if (wanted.crops) {
    const crops = yield* findCrops(registry, items, onCrop);
    plans.push(planOf(items, crops, cropTo));
  }
  return together(plans);
});

/** All that is to be done to the edits, in the order it is done. */
const planEdits = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  items: readonly FileItem[],
  quality: ReadonlyMap<FileItem, number | undefined>,
  show: Show,
) {
  const each = yield* planEach(registry, items, show("crop"));
  if (!registry.get(wantedFinishAtom).matches) return each;
  const matches = yield* planMatches(registry, items, quality, each, show);
  return together([each, matches]);
});

/** Saves what was planned, as one version of each photo. */
const save = (registry: AtomRegistry, items: readonly FileItem[], plan: Plan) =>
  changeAll(
    items,
    (edits, key) => asOne(plan.changeOf(key), systemStamp)(edits),
    registry,
  );

/** What came of it. */
export interface Finished {
  /** How many photos were looked at, and how many of them were kept. */
  readonly of: number;
  readonly kept: number;
  /** Photos that something could not be done to. */
  readonly failed: number;
}

const resultOf = (
  targets: readonly FileItem[],
  kept: readonly FileItem[],
  { missing }: Plan,
  failed: number,
): Finished => ({
  of: targets.length,
  kept: kept.length,
  // One photo can fail in two ways.
  failed: Math.min(kept.length, missing.length + failed),
});

const finish = Effect.fnUntraced(function* (registry: AtomRegistry) {
  const wanted = registry.get(wantedFinishAtom);
  const targets = registry.get(finishTargetsAtom);
  const place = registry.get(openPlaceAtom);
  // Asked first: a browser opens it only right after a press.
  const choose = wanted.exports ? yield* chooseFolder : null;
  const show: Show = (part) => (progress) =>
    registry.set(partProgressAtom, { part, ...progress });
  yield* settleEdits(registry);

  const { best, quality } =
    wanted.keepsBest || wanted.matches
      ? yield* judge(registry, targets, show)
      : { best: targets, quality: new Map<FileItem, number | undefined>() };
  const kept = wanted.keepsBest ? best : targets;
  const plan = yield* planEdits(registry, kept, quality, show);
  const { failed } = yield* save(registry, kept, plan);
  if (isSamePlace(registry.get(openPlaceAtom), place)) {
    registry.set(chooseFilesAtom, kept);
  }
  if (choose && kept.length > 0) {
    show("export")({ at: 1, of: kept.length });
    const options = registry.get(usedOptionsAtom);
    const exported = yield* saveInto(registry, kept, options, choose);
    return resultOf(targets, kept, plan, failed + exported.failed);
  }
  return resultOf(targets, kept, plan, failed);
});

/**
 * Does all that is wanted to the photos. Nothing is edited when it is stopped
 * before the edits are saved. Answers with `null` when no folder was chosen.
 */
export const finishAtom = keepAlive(
  editsRuntime.fn((_: void, { registry }: FnContext) =>
    finish(registry).pipe(
      Effect.catchTag("PickCancelled", () => Effect.succeed(null)),
      Effect.ensuring(Effect.sync(() => registry.set(partProgressAtom, null))),
      Effect.provide(checkLayer),
    ),
  ),
);

const nowhere = () => {};

/**
 * Gives photos that just came their preset and their crop. The rest can only be
 * told once the shoot is over.
 */
const finishNew = Effect.fnUntraced(function* (registry: AtomRegistry) {
  const arrived = registry.get(arrivedAtom);
  registry.set(arrivedAtom, []);
  const place = registry.get(openPlaceAtom);
  if (!registry.get(isWatchingAtom)) return;
  const names = new Set(
    arrived
      .filter((one) => isSamePlace(one.place, place))
      .flatMap((one) => one.names),
  );
  const all = yield* getResult(registry, galleryAtom(place), {
    suspendOnWaiting: true,
  });
  const items = all.filter((item) => isPhoto(item) && names.has(item.name));
  if (items.length === 0) return;
  yield* save(registry, items, yield* planEach(registry, items, nowhere));
});

/** Does it whenever photos came, for as long as something mounts this. */
export const finishNewAtom = editsRuntime.atom(({ registry }) =>
  toStream(registry, arrivedAtom).pipe(
    Stream.filter((arrived) => arrived.length > 0),
    Stream.runForEach(() => finishNew(registry)),
    Effect.provide(checkLayer),
  ),
);
