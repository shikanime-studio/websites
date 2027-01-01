import type { ToldTool } from "@shikanime-studio/mcp";
import type { Ability } from "./assistant-tools";
import { ToldToolSchema } from "@shikanime-studio/mcp";
import { Schema } from "effect";
import { make } from "effect/reactivity/Atom";
import { liveToolsAtom } from "../live/live-tools";
import { assistantToolsAtom, pluginsAtom } from "../plugins/plugin-atoms";
import { moduleTool } from "./module-tools";

/** All that an assistant can ask for now, whoever it is. */

/** A fill is made on the screen, by who pays for it. */
const moduleToolsAtom = make((get) =>
  get(pluginsAtom)
    .filter(({ kind }) => kind !== "patch")
    .map(moduleTool),
);

export const abilitiesAtom = make((get): readonly Ability[] => [
  ...get(assistantToolsAtom),
  ...get(moduleToolsAtom),
  ...get(liveToolsAtom),
]);

const isTold = Schema.is(ToldToolSchema);

/**
 * What an assistant outside of Fade has to be told. One that MCP has no way to
 * name, such as that of an effect with a very long id, is left out.
 */
export const toldToolsAtom = make((get): readonly ToldTool[] =>
  get(abilitiesAtom).flatMap(({ id, edits, told }) => {
    const tool = told && { ...told, name: id, edits };
    return isTold(tool) ? [tool] : [];
  }),
);
