import type { Graph } from "./edit-graph";
import type { PhotoEdits, Stamp } from "./edits";
import { Equal } from "effect";
import { drawnGraph } from "./edit-graph";
import { forkFrom, replaceDraft, shownVersion } from "./edits";
import { markExported, noteOn, pinVersion, writeNote } from "./marks";

/** A look that a photo had once, kept from somewhere else. */
export interface KeptLook {
  readonly graph: Graph;
  /** What a version is called that has to be made for it. */
  readonly label: string;
  /** Empty when nobody wrote one. */
  readonly note: string;
  readonly exportedAt: number;
}

/** A version after the first one, whatever else came of that. */
function addAside(
  edits: PhotoEdits,
  graph: Graph,
  label: string,
  stamp: Stamp,
) {
  // A draft that is being changed is no version yet, and none of this.
  const saved = { ...edits, draft: shownVersion(edits).stack };
  const fork = forkFrom(saved, edits.versions[0]!.id, stamp);
  return replaceDraft(fork, graph, label, stamp);
}

/**
 * Pins the version that looks this way, and adds the note to its own. When the
 * photo has none any more, that is a new one on a fork of its own. What is on
 * screen stays as it is.
 */
export function keepLook(
  edits: PhotoEdits,
  { graph, label, note, exportedAt }: KeptLook,
  stamp: Stamp,
): PhotoEdits {
  const drawn = drawnGraph(graph);
  const known = [...edits.versions]
    .reverse()
    .find(({ stack }) => Equal.equals(drawnGraph(stack), drawn));
  const { versions, forks } = known
    ? edits
    : addAside(edits, graph, label, stamp);
  const { id } = known ?? versions.at(-1)!;
  const said = noteOn(edits, id);
  const text = said.includes(note) ? said : said ? `${said}, ${note}` : note;
  const marked = markExported({ ...edits, versions, forks }, id, exportedAt);
  return writeNote(pinVersion(marked, id, "pinned", stamp), id, text, stamp);
}
