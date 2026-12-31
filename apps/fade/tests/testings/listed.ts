import { existsSync, readdirSync, readFileSync } from "node:fs";
import { Schema } from "effect";

/** What the marketplace has, from its folders. */

const Folders = new URL(
  "../../../../packages/effects/listed/",
  import.meta.url,
);
const About = Schema.fromJsonString(Schema.Struct({ name: Schema.String }));

export const listedPlugins = readdirSync(Folders).map((id) => ({
  id,
  isPreset: existsSync(new URL(`${id}/preset.json`, Folders)),
  isAction: existsSync(new URL(`${id}/action.ts`, Folders)),
  ...Schema.decodeUnknownSync(About)(
    readFileSync(new URL(`${id}/about.json`, Folders), "utf8"),
  ),
}));

/** Those that change how a photo looks. An action has no look to show. */
export const listedLooks = listedPlugins.filter(({ isAction }) => !isAction);
