import type { ExportFormat, ExportOptions } from "@shikanime-studio/images";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { MessageKey } from "../../i18n/messages";
import type { FileItem } from "../photos/fs";
import type { ReleaseSource } from "../releases/release-export";
import type { ExportProgress } from "./export-each";
import { BrowserKeyValueStore } from "@effect/platform-browser";
import { ExportOptionsSchema, settleOptions } from "@shikanime-studio/images";
import { Effect, Schema } from "effect";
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
import { selectedItemAtom } from "../photos/gallery-atoms";
import { exportersAtom } from "../plugins/plugin-atoms";
import { releasing } from "../releases/release-export";
import { chooseDestination, chooseFolder, exportPhoto } from "./export";
import { exportEach } from "./export-each";
import { formatAmong } from "./exporters";
import { UsualPattern } from "./file-name";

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

/** What exported files are called, remembered as the options are. */
export const exportPatternAtom = keepAlive(
  kvs({
    runtime: runtime(BrowserKeyValueStore.layerLocalStorage),
    key: "fade-export-name",
    schema: Schema.String,
    defaultValue: () => UsualPattern,
  }),
);

/** The same, with a format that is not switched off. */
export const usedOptionsAtom = make((get): ExportOptions => {
  const options = get(exportOptionsAtom);
  return { ...options, type: formatAmong(get(exportersAtom), options.type) };
});

/** What a file is made by: what the format can do of what was chosen. */
export const settledOptionsAtom = writable(
  (get) => settleOptions(get(usedOptionsAtom)),
  // The rest stays as it was chosen, for a format that can do more.
  (ctx, change: Partial<ExportOptions>) =>
    ctx.set(exportOptionsAtom, { ...ctx.get(usedOptionsAtom), ...change }),
);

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

/** The photos that were chosen together, or else the one on screen. */
export const selectedPhotos = (
  shown: FileItem | null,
  chosen: readonly FileItem[],
): readonly FileItem[] =>
  (chosen.length > 0 ? chosen : shown ? [shown] : []).filter(isPhoto);

/** The photos that an export is of now. */
export const exportedItemsAtom = make((get) =>
  selectedPhotos(get(selectedItemAtom), get(chosenFilesAtom)),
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
    const pattern = registry.get(exportPatternAtom);
    return yield* releasing(
      registry,
      (exportOne) =>
        showingProgress(registry, (onProgress) =>
          exportEach(
            items,
            (item, number) =>
              exportOne(item, (draw) =>
                exportPhoto(
                  item.name,
                  options,
                  (wanted) =>
                    // Edits may still be on their way to the chosen photos.
                    Effect.andThen(settleEdits(registry), draw(wanted)),
                  choose,
                  { pattern, number, of: items.length },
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
