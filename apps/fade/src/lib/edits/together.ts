import type { DraftCommand, EditCommand } from "./edit-commands";
import type { PhotoEdits, Stamp } from "./edits";
import { Result } from "effect";
import { run } from "./edit-commands";
import { placesIn } from "./edit-graph";
import { isForOne } from "./edits";

/** Doing to several photos what was done to one, as data. */

/**
 * Whether a command suits any photo. A crop, healed spots, what fills a part and
 * what bends it are made for one, and so is its history.
 */
export function isForAll(command: EditCommand): command is DraftCommand {
  switch (command._tag) {
    case "crop":
    case "heal":
    case "reshape":
    case "fillLayer":
    case "showVersion":
    case "fork":
    case "switchFork":
    case "commit":
    case "pin":
    case "note":
    case "title":
      return false;
    case "adjust":
      return !isForOne(command.module);
    default:
      return true;
  }
}

/**
 * The same command, with an id for all that it adds. Every photo then knows a
 * new step by the same id, and later commands find it in each.
 */
export function withIds(command: EditCommand, stamp: Stamp): EditCommand {
  switch (command._tag) {
    case "addLayer":
    case "addBranch":
    case "applyPreset":
      return { ...command, id: command.id ?? stamp.id() };
    case "placeLayer":
      return { ...command, to: command.to ?? stamp.id() };
    case "addSplit":
      return {
        ...command,
        id: command.id ?? stamp.id(),
        branches: command.branches ?? [stamp.id(), stamp.id()],
      };
    default:
      return command;
  }
}

/** A new step goes last where the one it should follow is not there. */
function fitted({ draft }: PhotoEdits, command: DraftCommand): DraftCommand {
  if (command._tag !== "addLayer" && command._tag !== "addSplit")
    return command;
  const { after, ...others } = command;
  return after === undefined || placesIn(draft).includes(after)
    ? command
    : others;
}

/**
 * Run the commands on another photo. One that is refused is passed over, such
 * as one for a step that this photo does not have.
 */
export const replay = (
  edits: PhotoEdits,
  commands: readonly DraftCommand[],
  stamp: Stamp,
): PhotoEdits =>
  commands.reduce(
    (before, command) =>
      Result.getOrElse(
        run(before, fitted(before, command), stamp),
        () => before,
      ),
    edits,
  );
