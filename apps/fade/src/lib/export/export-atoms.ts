import type { ExportFormat, ExportOptions } from "@shikanime-studio/images";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { MessageKey } from "../../i18n/messages";
import type { FileItem } from "../photos/fs";
import type { ReleaseSource } from "../releases/release-export";
import type { Chosen } from "../ui-atoms";
import type { ExportProgress } from "./export-each";
import { BrowserKeyValueStore } from "@effect/platform-browser";
import { ExportOptionsSchema } from "@shikanime-studio/images";
import { Effect } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import {
  keepAlive,
  kvs,
  make,
  runtime,
  writable,
} from "effect/reactivity/Atom";
import { findingAtom } from "../compatibility/compatibility-atoms";
import { editsRuntime } from "../edits/edit-session";
import { settleEdits } from "../edits/together-atoms";
import { chosenFilesAtom, isPhoto } from "../photos/chosen-atoms";
import { galleryFilesAtom, selectedItemAtom } from "../photos/gallery-atoms";
import { exportersAtom } from "../plugins/plugin-atoms";
import { releasing } from "../releases/release-export";
import { chosenAtom } from "../ui-atoms";
import { chooseDestination, chooseFolder, exportPhoto } from "./export";
import { exportEach } from "./export-each";
import { formatAmong } from "./exporters";

/**
 * How photos are exported, remembered from one to the next. Kept for as long as
 * the page, for the same reason as the presets.
 */
export const exportOptionsAtom = keepAlive(
  kvs({
    runtime: runtime(BrowserKeyValueStore.layerLocalStorage),
    key: "fade-export",
    schema: ExportOptionsSchema,
    defaultValue: (): ExportOptions => ({ type: "image/jpeg", quality: 0.92 }),
  }),
);

/** The same, with a format that is not switched off. */
export const usedOptionsAtom = make((get): ExportOptions => {
  const options = get(exportOptionsAtom);
  return { ...options, type: formatAmong(get(exportersAtom), options.type) };
});

/** Why this browser can't write some of the formats, by format. */
export const unwritableAtom = make((get) => {
  const why = new Map<ExportFormat, MessageKey>();
  for (const { id, needs } of get(exportersAtom)) {
    if (needs === undefined) continue;
    const finding = AsyncResult.getOrElse(get(findingAtom(needs)), () => null);
    if (finding && !finding.isWorking) why.set(id, finding.advice);
  }
  return why;
});

/** Which photos to export: the one on screen, those chosen, or all. */
export type ExportScope = "one" | "chosen" | "all";

export type ExportChoices = ReadonlyMap<ExportScope, readonly FileItem[]>;

/** What there is to choose from. Two that would be the same are one. */
export const choicesOf = (
  shown: FileItem | null,
  chosen: readonly FileItem[],
  files: readonly FileItem[],
): ExportChoices => {
  const all = files.filter(isPhoto);
  const several = chosen.filter(isPhoto);
  const choices = new Map<ExportScope, readonly FileItem[]>([
    ["one", shown && isPhoto(shown) ? [shown] : []],
  ]);
  if (several.length > 1 && several.length < all.length) {
    choices.set("chosen", several);
  }
  if (all.length > 1) choices.set("all", all);
  return choices;
};

export const exportChoicesAtom = make((get) =>
  choicesOf(get(selectedItemAtom), get(chosenFilesAtom), get(galleryFilesAtom)),
);

/** What was asked for, until other photos are chosen. */
const wantedScopeAtom = keepAlive(
  make<{ readonly scope: ExportScope; readonly chosen: Chosen } | null>(null),
);

/** Photos that were chosen together are what someone wants to export. */
export const exportScopeAtom = writable(
  (get): ExportScope => {
    const choices = get(exportChoicesAtom);
    const wanted = get(wantedScopeAtom);
    const chosen = get(chosenAtom);
    if (wanted?.chosen === chosen && choices.has(wanted.scope)) {
      return wanted.scope;
    }
    if (choices.has("chosen")) return "chosen";
    const areAllChosen = get(chosenFilesAtom).filter(isPhoto).length > 1;
    return areAllChosen ? "all" : "one";
  },
  (ctx, scope: ExportScope) =>
    ctx.set(wantedScopeAtom, { scope, chosen: ctx.get(chosenAtom) }),
);

/** The photos that an export is of now. */
export const exportedItemsAtom = make(
  (get) => get(exportChoicesAtom).get(get(exportScopeAtom)) ?? [],
);

/** How far an export of several photos is. */
export const exportProgressAtom = keepAlive(make<ExportProgress | null>(null));

/** Tells how far it is for as long as it runs. */
export const showingProgress = <A, E, R>(
  registry: AtomRegistry,
  run: (show: (progress: ExportProgress) => void) => Effect.Effect<A, E, R>,
) =>
  run((progress) => registry.set(exportProgressAtom, progress)).pipe(
    Effect.ensuring(Effect.sync(() => registry.set(exportProgressAtom, null))),
  );

/**
 * Saves photos with their edits where the user says, which is asked once. Run
 * it in the click, since it opens a picker first. Answers with `null` when the
 * user closed the picker. In a project they are kept as a release.
 */
export const saveItems = (
  registry: AtomRegistry,
  items: readonly FileItem[],
  options: ExportOptions,
  source?: ReleaseSource,
) =>
  Effect.gen(function* () {
    const choose = items.length > 1 ? yield* chooseFolder : chooseDestination;
    return yield* releasing(
      registry,
      (exportOne) =>
        showingProgress(registry, (onProgress) =>
          exportEach(
            items,
            (item) =>
              exportOne(item, (draw) =>
                exportPhoto(
                  item.name,
                  options,
                  (wanted) =>
                    // Edits may still be on their way to the chosen photos.
                    Effect.andThen(settleEdits(registry), draw(wanted)),
                  choose,
                ),
              ),
            { onProgress, stops: ({ _tag }) => _tag === "PickCancelled" },
          ),
        ),
      source,
    );
  }).pipe(Effect.catchTag("PickCancelled", () => Effect.succeed(null)));

export const exportAtom = editsRuntime.fn((options: ExportOptions, get) =>
  Effect.suspend(() => {
    const items = get(exportedItemsAtom);
    return items.length === 0
      ? Effect.succeed(null)
      : saveItems(get.registry, items, options);
  }),
);
