import type { RenderPlugin } from "@shikanime-studio/images";
import { isActive, overlaysOf } from "@shikanime-studio/images";
import { make, withEquality } from "effect/reactivity/Atom";
import { adviceAtom } from "../compatibility/compatibility-atoms";
import { overlaysAtom } from "../edits/edits-atoms";
import { pluginsAtom } from "../plugins/plugin-atoms";
import { sameItems } from "../same-items";

/** Whether a module draws only where there is WebGPU. */
export const computes = (plugin: RenderPlugin): boolean =>
  plugin.kind === "pass" && plugin.computes === true;

/** What the photo on screen has of those, where they can't be drawn. */
export const undrawnAtom = make((get): readonly RenderPlugin[] => {
  const overlays = overlaysOf(get(overlaysAtom));
  const used = get(pluginsAtom).filter(
    (plugin) =>
      computes(plugin) &&
      overlays.some(({ modules }) => isActive(plugin, modules)),
  );
  // Nothing is tried for a photo that has none.
  return used.length > 0 && get(adviceAtom("effects")) !== null ? used : [];
}).pipe(withEquality(sameItems));
