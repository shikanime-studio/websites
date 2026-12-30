import type { ToolDefinition } from "./inputs";
import { Schema } from "effect";

/**
 * What an assistant can ask of Transfert. It can't take a link back, as its
 * files would be gone for good, and it never learns of a password.
 */

export const tools = {
  list_transfers: {
    edits: false,
    title: "List sent files",
    description:
      "The links with files that the user sent and that still work: what is behind each, its size, how often it was downloaded, when it ends, and its address. Whoever has the address of one without a password gets the files.",
    input: Schema.Struct({}),
  },
  change_transfer: {
    edits: true,
    title: "Change a link",
    description:
      "Change what a link says, or let it end later or sooner. What is left out stays as it is.",
    input: Schema.Struct({
      transfer: Schema.String.annotate({
        description: "The id of a link, as list_transfers gives it",
      }),
      title: Schema.optionalKey(
        Schema.String.check(Schema.isMaxLength(200)).annotate({
          description: "What the files are of. Empty for none",
        }),
      ),
      message: Schema.optionalKey(
        Schema.String.check(Schema.isMaxLength(2000)).annotate({
          description: "What who opens the link reads. Empty for none",
        }),
      ),
      days: Schema.optionalKey(
        Schema.Literals([1, 3, 7, 30]).annotate({
          description: "How many days from now it ends",
        }),
      ),
    }),
  },
} as const satisfies Record<string, ToolDefinition>;
