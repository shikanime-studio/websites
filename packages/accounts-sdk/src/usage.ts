import { Use } from "@shikanime-studio/sdk/usage";
import { Schema } from "effect";

const app = Schema.Literals(["transfert"]);

/** What someone uses of an app, or that it did not answer. */
export const AppUsage = Schema.Union([
  Schema.TaggedStruct("Answered", { app, uses: Schema.Array(Use) }),
  Schema.TaggedStruct("Away", { app }),
]);
export type AppUsageType = (typeof AppUsage)["Type"];
