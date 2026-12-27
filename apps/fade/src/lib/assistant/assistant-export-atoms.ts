import type { ExportOptions } from "@shikanime-studio/images";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { FileItem } from "../photos/fs";
import { Effect } from "effect";
import { keepAlive, make } from "effect/reactivity/Atom";
import { getResult } from "effect/reactivity/AtomRegistry";
import { drawnGraph } from "../edits/edit-graph";
import { editsRuntime } from "../edits/edit-session";
import { globalLayer } from "../edits/edits";
import { chooseDestination, chooseFolder, exportPhoto } from "../export/export";
import { openPhotoAtom } from "../photos/photo-atoms";
import { editsOf } from "./assistant-photos";

/** What an assistant asks to save, which only the user can do. */

export interface ExportRequest {
  readonly by: string;
  readonly items: readonly FileItem[];
  readonly options: ExportOptions;
}

/** What the user is being asked, if anything. */
export const askToExportAtom = keepAlive(make<ExportRequest | null>(null));

const exportItem = Effect.fnUntraced(function* (
  item: FileItem,
  options: ExportOptions,
  choose: typeof chooseDestination,
  registry: AtomRegistry,
) {
  return yield* exportPhoto(
    item.name,
    options,
    Effect.fnUntraced(function* (wanted: ExportOptions) {
      const edits = yield* editsOf(registry, item);
      const { photo } = yield* getResult(registry, openPhotoAtom(item));
      return yield* photo.export(
        drawnGraph(edits?.draft ?? [globalLayer]),
        wanted,
      );
    }),
    choose,
  );
});

/**
 * Save what was asked for. Run it in the click, since it opens a picker first.
 * Answers with how many were saved, or `null` when the user closed the picker.
 */
export const allowExportAtom = editsRuntime.fn(
  ({ items, options }: ExportRequest, get) =>
    Effect.gen(function* () {
      // One picker for all of them, however many there are.
      const choose = items.length > 1 ? yield* chooseFolder : chooseDestination;
      const saved = yield* Effect.forEach(items, (item) =>
        exportItem(item, options, choose, get.registry).pipe(
          Effect.as(true),
          Effect.catchIf(
            ({ _tag }) => _tag !== "PickCancelled",
            (error) =>
              Effect.as(
                Effect.logError("Could not export a photo:", error),
                false,
              ),
          ),
        ),
      );
      const count = saved.filter(Boolean).length;
      return { saved: count, failed: saved.length - count };
    }).pipe(Effect.catchTag("PickCancelled", () => Effect.succeed(null))),
);
