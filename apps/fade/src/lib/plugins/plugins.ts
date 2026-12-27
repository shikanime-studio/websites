import type { RenderPlugin } from "@shikanime-studio/images";
import { builtinPlugins } from "@shikanime-studio/images";

/**
 * The rendering modules that Fade has, in the order they run. Adding one here is
 * all it takes. Which of them are switched on is in `plugin-atoms.ts`: edits can
 * hold settings of any of these, so what reads or changes edits goes by this.
 */
export const plugins: readonly RenderPlugin[] = builtinPlugins;

export const findPlugin = (id: string): RenderPlugin | undefined =>
  plugins.find((plugin) => plugin.id === id);
