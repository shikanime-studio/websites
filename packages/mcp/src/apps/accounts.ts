import type { ToolDefinition } from "./inputs";
import { Schema } from "effect";
import { whole } from "./inputs";

/**
 * What an assistant can ask of Accounts: to look, and at very little. How the
 * user signs in, where, and their address are not for it, and it changes
 * nothing.
 */

export const tools = {
  list_news: {
    edits: false,
    title: "List notifications",
    description:
      "What the studio's apps told the user, the newest first, with the page that each is about and whether it was read. Listing them does not mark them as read.",
    input: Schema.Struct({
      limit: Schema.optionalKey(
        whole(1, 100, "The most to list. 30 when left out"),
      ),
    }),
  },
  list_connected_apps: {
    edits: false,
    title: "List connected apps",
    description:
      "The apps that the user allowed to use their account, what each may do, and since when.",
    input: Schema.Struct({}),
  },
} as const satisfies Record<string, ToolDefinition>;
