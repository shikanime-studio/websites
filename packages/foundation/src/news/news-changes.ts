import type { News } from "@shikanime-studio/accounts-sdk/news";
import {
  ReadNewsSchema,
  SwitchNewsSchema,
} from "@shikanime-studio/accounts-sdk/news";
import { Schema } from "effect";

/** What someone changes about their news, with or without a connection. */
export const NewsChangeSchema = Schema.Union([
  Schema.TaggedStruct("readNews", ReadNewsSchema.fields),
  Schema.TaggedStruct("switchNews", SwitchNewsSchema.fields),
]);
export type NewsChange = (typeof NewsChangeSchema)["Type"];

/**
 * What was read last, with the changes that wait on top. To have one on top of
 * an answer that has it already changes nothing.
 */
export const newsWith = (news: News, changes: readonly NewsChange[]): News =>
  changes.reduce((before, change) => {
    if (change._tag === "readNews") {
      const read = new Set(change.ids);
      return {
        ...before,
        items: before.items.map((item) =>
          read.has(item.id) ? { ...item, state: "read" as const } : item,
        ),
      };
    }
    const others = before.muted.filter((app) => app !== change.app);
    return {
      ...before,
      muted: change.state === "muted" ? [...others, change.app] : others,
    };
  }, news);
