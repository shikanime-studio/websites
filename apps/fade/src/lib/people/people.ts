import type { Graph, Overlay } from "@shikanime-studio/images";
import { isActive, overlaysOf } from "@shikanime-studio/images";
import { findPlugin } from "../plugins/plugins";

/** The id of the plugin that finds people, as Settings knows it. */
export const PeoplePluginId = "people";

/** Whether any of these modules changes faces, which have to be found. */
const changesFaces = (modules: Overlay["modules"]): boolean =>
  Object.keys(modules).some((id) => {
    const plugin = findPlugin(id);
    return plugin?.kind === "shape" && isActive(plugin, modules);
  });

/** Whether anything goes by who is in the photo, or by what of them is where. */
export const usesPeople = (overlays: Graph): boolean =>
  overlaysOf(overlays).some(
    ({ mask, modules }) => mask.kind === "people" || changesFaces(modules),
  );
