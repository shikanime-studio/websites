import type { EditCommand } from "./edit-commands";
import { toolOfModule } from "../workspace/joined-tools";

/**
 * What a command works on: one tool, of one step. Commands on the same one are
 * steps of the same version, until someone goes on to another. What makes or
 * marks versions itself has none.
 */
export function subjectOf(command: EditCommand): string | null {
  switch (command._tag) {
    case "adjust":
    case "namePoint":
      return `tool:${command.layer}:${toolOfModule(command.module)}`;
    case "applyModules":
    case "fillLayer":
      return `tools:${command.layer}`;
    case "applyPreset":
    case "setPresetStrength":
    case "removePreset":
      return "preset";
    case "crop":
    case "heal":
    case "reshape":
      return command._tag;
    case "addLayer":
    case "addSplit":
      return `step:${command.id}`;
    case "addBranch":
      return `step:${command.split}`;
    case "patchLayer":
    case "patchSplit":
    case "placeLayer":
    case "joinSplit":
    case "moveStep":
      return `step:${command.id}`;
    case "removeStep":
    case "removeBranch":
      return `removed:${command.id}`;
    case "showVersion":
    case "fork":
    case "switchFork":
    case "commit":
    case "pin":
    case "note":
    case "title":
      return null;
  }
}
