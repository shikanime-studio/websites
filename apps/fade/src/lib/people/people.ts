import type { Graph, Overlay, RenderPlugin } from "@shikanime-studio/images";
import { isActive, overlaysOf } from "@shikanime-studio/images";
import { findPlugin } from "../plugins/plugins";

/** The id of the plugin that finds people, as Settings knows it. */
export const PeoplePluginId = "people";

/** What a plugin changes the shape of. */
type Shaped = Extract<RenderPlugin, { kind: "shape" }>["of"];

/** Whether any of these modules changes the shape of these, once found. */
const changes = (modules: Overlay["modules"], what: readonly Shaped[]) =>
  Object.keys(modules).some((id) => {
    const plugin = findPlugin(id);
    return (
      plugin?.kind === "shape" &&
      what.includes(plugin.of) &&
      isActive(plugin, modules)
    );
  });

/** Whether any of these modules goes by where people are. */
const looksAtPeople = (modules: Overlay["modules"]) =>
  Object.keys(modules).some((id) => {
    const plugin = findPlugin(id);
    return (
      plugin?.kind === "pass" &&
      plugin.looksAtPeople === true &&
      isActive(plugin, modules)
    );
  });

/** Whether anything goes by who is in the photo, or by what of them is where. */
export const usesPeople = (overlays: Graph): boolean =>
  overlaysOf(overlays).some(
    ({ mask, modules }) =>
      mask.kind === "people" ||
      looksAtPeople(modules) ||
      changes(modules, ["faces", "bodies"]),
  );

/** Whether their bodies have to be found as well, which takes one more model. */
export const usesBodies = (overlays: Graph): boolean =>
  overlaysOf(overlays).some(({ modules }) => changes(modules, ["bodies"]));
