import type { ExportOptions } from "@shikanime-studio/images";
import { BrowserKeyValueStore } from "@effect/platform-browser";
import { ExportOptionsSchema } from "@shikanime-studio/images";
import { Effect } from "effect";
import { fn, keepAlive, kvs, runtime } from "effect/reactivity/Atom";
import { overlaysAtom } from "../edits/edits-atoms";
import { galleryViewAtom, selectedDrawingAtom } from "../photos/gallery-atoms";
import { exportPhoto } from "./export";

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

/** Export the photo on screen with its edits. Answers with its new name. */
export const exportAtom = fn((options: ExportOptions, get) =>
  Effect.gen(function* () {
    const { selectedFile } = yield* get.result(galleryViewAtom);
    const photo = get(selectedDrawingAtom);
    if (!selectedFile || !photo) return null;
    const overlays = get(overlaysAtom);
    return yield* exportPhoto(selectedFile.name, options, (wanted) =>
      photo.export(overlays, wanted),
    ).pipe(Effect.catchTag("PickCancelled", () => Effect.succeed(null)));
  }),
);
