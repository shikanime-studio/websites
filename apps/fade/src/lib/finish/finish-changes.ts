import type { PhotoEdits, Stamp } from "../edits/edits";
import type { Preset } from "../presets/presets";
import { Result } from "effect";
import { run } from "../edits/edit-commands";
import { replaceDraft } from "../edits/edits";

/** What finishing a shoot does to the edits of each photo. Pure. */

/** What is done to the edits of one photo. */
export type Change = (edits: PhotoEdits) => PhotoEdits;

/** One after the other, as one change. */
export const inTurn =
  (changes: readonly Change[]): Change =>
  (edits) =>
    changes.reduce((changed, change) => change(changed), edits);

/** What the version is called that comes of it. */
export const FinishLabel = "Finish a shoot";

/** All of a change as one version, however many steps it touches. */
export const asOne =
  (change: Change, stamp: Stamp): Change =>
  (edits) =>
    replaceDraft(edits, change(edits).draft, FinishLabel, stamp);

/** Gives a preset as a press on it does. */
export const giving =
  (
    { id, name, modules, people }: Omit<Preset, "origin" | "group">,
    stamp: Stamp,
  ): Change =>
  (edits) => {
    const given = { preset: id, name, modules, ...(people && { people }) };
    const command = { _tag: "applyPreset", ...given } as const;
    return Result.getOrElse(run(edits, command, stamp), () => edits);
  };
