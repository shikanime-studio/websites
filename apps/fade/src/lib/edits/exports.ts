import type { Graph } from "./edit-graph";
import type { PhotoEdits, Version } from "./edits";
import { Equal } from "effect";
import { drawnGraph } from "./edit-graph";
import { currentFork, history, shownVersion } from "./edits";
import { exportedAt, markExported } from "./marks";

/** Which version of a photo was exported, and whether it changed since. */

type Saved = Omit<PhotoEdits, "draft">;

export interface VersionExport {
  /** When it had the edits that were exported. */
  readonly at: number;
  /** Whether the line it is on still looks the same. */
  readonly state: "current" | "changed";
}

const looksLike = (graph: Graph) => {
  const drawn = drawnGraph(graph);
  return ({ stack }: Version) => Equal.equals(drawnGraph(stack), drawn);
};

/**
 * Marks the version with these steps: the one on screen, or else the newest.
 * Without such a version there is nothing to mark.
 */
export function noteExport(
  edits: PhotoEdits,
  graph: Graph,
  at: number,
): PhotoEdits {
  const isIt = looksLike(graph);
  const newestFirst = [...edits.versions].sort(
    (a, b) => b.createdAt - a.createdAt,
  );
  const version = [shownVersion(edits), ...newestFirst].find(isIt);
  return version ? markExported(edits, version.id, at) : edits;
}

/**
 * What is known of the export of a version. It goes by the line on screen, or
 * by all others when the version is not on that one.
 */
export function exportOf(edits: Saved, version: Version): VersionExport | null {
  const at = exportedAt(edits, version.id);
  if (at === undefined) return null;
  const isOn = (fork: string) =>
    history(edits, fork).some(({ id }) => id === version.id);
  const { id: current } = currentFork(edits);
  const lines = isOn(current)
    ? [current]
    : edits.forks.map(({ id }) => id).filter(isOn);
  const isSame = looksLike(version.stack);
  const wentOn = (fork: string) => {
    const head = history(edits, fork)[0]!;
    return head.createdAt > at && !isSame(head);
  };
  return { at, state: lines.every(wentOn) ? "changed" : "current" };
}
