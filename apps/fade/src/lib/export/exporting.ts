import type { ExportOptions } from "@shikanime-studio/images";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { Graph } from "../edits/edit-graph";
import type { EditsStore } from "../edits/edits-store";
import type { FileItem } from "../photos/fs";
import { Effect, Result } from "effect";
import { changeEdits } from "../edits/change-edits";
import { commit, systemStamp } from "../edits/edits";
import { noteExport } from "../edits/exports";
import { editsKeyOf } from "../photos/fs";
import { drawMarked } from "../watermark/draw-marked";

/** Exporting photos, wherever they go: each version knows that it went out. */

interface Drawn {
  readonly graph: Graph;
  /** When the photo had these steps. */
  readonly at: number;
}

/** Draws a photo as a file, and notes what it was drawn with. */
export const drawNow = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  item: FileItem,
  note: (drawn: Drawn) => void,
  options: ExportOptions,
) {
  // The steps become a version, to mark that one.
  const { draft: graph } = yield* changeEdits(
    yield* editsKeyOf(item),
    (edits) => Result.succeed(commit(edits, systemStamp)),
    registry,
  );
  // What is edited while it is drawn comes later than this.
  const at = Date.now();
  const file = yield* drawMarked(registry, item, graph, options);
  note({ graph, at });
  return file;
});

export type Draw = (options: ExportOptions) => ReturnType<typeof drawNow>;

/**
 * Marks the version that arrived somewhere as a file. An export is not lost
 * when that can't be saved.
 */
const markArrived = (
  registry: AtomRegistry,
  item: FileItem,
  { graph, at }: Drawn,
) =>
  editsKeyOf(item).pipe(
    Effect.flatMap((key) =>
      changeEdits(
        key,
        (edits) => Result.succeed(noteExport(edits, graph, at)),
        registry,
      ),
    ),
    Effect.catch((error) =>
      Effect.logWarning("Could not mark what was exported:", error),
    ),
  );

/** Exports one photo, by way of what it is drawn with. */
export const exportOne = <A, E, R>(
  registry: AtomRegistry,
  item: FileItem,
  save: (draw: Draw) => Effect.Effect<A, E, R>,
): Effect.Effect<A, E, EditsStore | R> =>
  Effect.suspend(() => {
    let last: Drawn | null = null;
    const note = (drawn: Drawn) => {
      last = drawn;
    };
    return Effect.tap(
      save((options) => drawNow(registry, item, note, options)),
      () => (last ? markArrived(registry, item, last) : Effect.void),
    );
  });
