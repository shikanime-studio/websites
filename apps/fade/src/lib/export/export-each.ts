import { Effect } from "effect";

/** Exporting several photos as one thing. Nothing here knows where they go. */

export interface Exported {
  /** The names they have there. */
  readonly saved: readonly string[];
  readonly failed: number;
}

export interface ExportProgress {
  /** Which one it is at, from 1. */
  readonly at: number;
  readonly of: number;
}

/**
 * Exports one after the other, counted from 1, as each fills the graphics card. One that fails
 * is counted and the next goes on, unless the reason `stops` them all. A photo
 * by itself fails with its reason.
 */
export const exportEach = Effect.fnUntraced(function* <A, E, R>(
  items: readonly A[],
  exportOne: (item: A, number: number) => Effect.Effect<string, E, R>,
  {
    stops = () => false,
    onProgress = () => {},
  }: {
    readonly stops?: (error: E) => boolean;
    readonly onProgress?: (progress: ExportProgress) => void;
  } = {},
) {
  const saved: string[] = [];
  let failed = 0;
  for (const [index, item] of items.entries()) {
    onProgress({ at: index + 1, of: items.length });
    const name = yield* exportOne(item, index + 1).pipe(
      Effect.catchIf(
        (error) => items.length > 1 && !stops(error),
        (error) =>
          Effect.as(Effect.logError("Could not export a photo:", error), null),
      ),
    );
    if (name === null) failed++;
    else saved.push(name);
  }
  return { saved, failed } satisfies Exported;
});
