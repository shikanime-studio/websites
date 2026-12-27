import type { RenderPlugin } from "@shikanime-studio/images";
import { builtinPlugins } from "@shikanime-studio/images";

/**
 * The rendering modules of Fade, in the order they run. The worker draws with
 * this list and a workspace shows its sliders, so adding a module here is all
 * it takes.
 */
export const plugins: readonly RenderPlugin[] = builtinPlugins;

export const findPlugin = (id: string): RenderPlugin | undefined =>
  plugins.find((plugin) => plugin.id === id);
