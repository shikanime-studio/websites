import type { Graph } from "@shikanime-studio/images";
import { overlaysOf } from "@shikanime-studio/images";

/** The id of the plugin that finds people, as Settings knows it. */
export const PeoplePluginId = "people";

/** Whether anything shows only on some of what is in the photo. */
export const usesPeople = (overlays: Graph): boolean =>
  overlaysOf(overlays).some(({ mask }) => mask.kind === "people");
