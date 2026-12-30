import type { ToolDefinition } from "./inputs";
import { Schema } from "effect";
import { whole } from "./inputs";

/** What an assistant can ask of Reiya, which is what anybody can see there. */

const words = Schema.String.check(
  Schema.isMinLength(1),
  Schema.isMaxLength(200),
);

const limit = Schema.optionalKey(
  whole(1, 100, "The most to list. 30 when left out"),
);

const matching = (what: string) =>
  Schema.optionalKey(
    words.annotate({ description: `Only ${what} with this in the name` }),
  );

export const tools = {
  list_conventions: {
    edits: false,
    title: "List conventions",
    description:
      "The conventions that Reiya knows, with when they start and the address of their page.",
    input: Schema.Struct({ search: matching("conventions"), limit }),
  },
  get_convention: {
    edits: false,
    title: "Get a convention",
    description:
      "One convention: when and where it is, who has a booth there, and the merch that they bring.",
    input: Schema.Struct({
      convention: Schema.String.check(
        Schema.isPattern(/^[a-z0-9-]{1,200}$/),
      ).annotate({
        description: "The id of a convention, as list_conventions gives it",
      }),
    }),
  },
  list_merch: {
    edits: false,
    title: "List merch",
    description:
      "The merch in Reiya, with who makes it, its price and whether it can be ordered.",
    input: Schema.Struct({ search: matching("merch or artists"), limit }),
  },
  find_characters: {
    edits: false,
    title: "Find characters",
    description:
      "Characters by name, also by another name that they go by, with what they are from.",
    input: Schema.Struct({
      name: words.annotate({ description: "The name, or a part of it" }),
      limit,
    }),
  },
} as const satisfies Record<string, ToolDefinition>;
