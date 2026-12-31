import type { ExportOptions } from "@shikanime-studio/images";
import type { FileItem } from "../photos/fs";
import { Effect } from "effect";
import { keepAlive, make } from "effect/reactivity/Atom";
import { editsRuntime } from "../edits/edit-session";
import { saveItems } from "../export/export-atoms";

/** What an assistant asks to save, which only the user can do. */

export interface ExportRequest {
  readonly by: string;
  readonly items: readonly FileItem[];
  readonly options: ExportOptions;
}

/** What the user is being asked, if anything. */
export const askToExportAtom = keepAlive(make<ExportRequest | null>(null));

/**
 * Save what was asked for. Run it in the click, since it opens a picker first.
 * Answers with how many were saved, or `null` when the user closed the picker.
 * Each request has one of its own.
 */
export const allowExportAtom = () =>
  editsRuntime.fn(({ items, options }: ExportRequest, get) =>
    Effect.map(
      saveItems(get.registry, items, options),
      (result) =>
        result && { saved: result.saved.length, failed: result.failed },
    ),
  );
