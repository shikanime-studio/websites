import type { Author, PhotoEdits, Version } from "../edits/edits";
import { Equal } from "effect";
import { history } from "../edits/edits";

/** The versions that an assistant added in one go, and what to go back to. */
export interface AssistantRun {
  readonly author: Author;
  /** What the photo was just before it. */
  readonly before: Version;
  /** How many edits the user made since. */
  readonly later: number;
}

/**
 * The latest edits of an assistant on this fork, unless an older version is on
 * screen, or the photo has been back to how it was before them: then there is
 * nothing left to undo.
 */
export function latestRun(edits: PhotoEdits): AssistantRun | null {
  if (edits.shown !== undefined) return null;
  const versions = history(edits);
  const last = versions.findIndex(({ author }) => author !== undefined);
  const author = versions[last]?.author;
  if (!author) return null;
  const before = versions.find(
    (version, index) => index > last && version.author?.name !== author.name,
  );
  if (!before) return null;
  const since = versions.slice(0, last).map(({ stack }) => stack);
  // A slider that still moves is an edit too, and not a version yet.
  if (!Equal.equals(versions[0]!.stack, edits.draft)) since.push(edits.draft);
  const isBack = [edits.draft, ...since].some((stack) =>
    Equal.equals(stack, before.stack),
  );
  return isBack ? null : { author, before, later: since.length };
}
