import type { Tool } from "../../lib/workspace/tools";
import { useAtomValue } from "@effect/atom-react";
import { pluginsAtom, toolsAtom } from "../../lib/plugins/plugin-atoms";
import { moduleTools } from "../../lib/workspace/own-tools";
import { compareTools } from "../../lib/workspace/tools";

/** Every tool that is on, with the settings of the rendering modules. */
export function useTools(): readonly Tool[] {
  const modules = useAtomValue(pluginsAtom);
  const tools = useAtomValue(toolsAtom);
  return [...tools, ...moduleTools(modules)].sort(compareTools);
}
