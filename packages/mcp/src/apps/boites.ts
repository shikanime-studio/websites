import type { ToolDefinition } from "./inputs";
import { Schema } from "effect";

/**
 * What an assistant can ask of Boites: to see how files are sorted, and to sort
 * them. It never reads what is in a file, and it deletes nothing.
 */

const folder = Schema.String.annotate({
  description:
    "The path of a folder, as list_folder gives it. Left out, the top one",
});

const name = Schema.String.check(
  Schema.isMinLength(1),
  Schema.isMaxLength(255),
).annotate({ description: "A name that nothing else in the folder has" });

export const tools = {
  list_folder: {
    edits: false,
    title: "List a folder",
    description:
      "The files and folders in a folder of the user, with the path of each, which the other tools take. A path is made of ids, not of names.",
    input: Schema.Struct({ folder: Schema.optionalKey(folder) }),
  },
  make_folder: {
    edits: true,
    title: "Make a folder",
    description: "Make a new, empty folder.",
    input: Schema.Struct({ folder: Schema.optionalKey(folder), name }),
  },
  move_item: {
    edits: true,
    title: "Move or rename",
    description:
      "Move a file or folder to another folder, give it another name, or both. What is left out stays as it is. Its path is another one after a move.",
    input: Schema.Struct({
      item: Schema.String.check(Schema.isMinLength(1)).annotate({
        description: "The path of the file or folder, as list_folder gives it",
      }),
      folder: Schema.optionalKey(
        Schema.String.annotate({
          description:
            "The path of the folder to move it to. Empty for the top",
        }),
      ),
      name: Schema.optionalKey(name),
    }),
  },
} as const satisfies Record<string, ToolDefinition>;
