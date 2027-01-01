import type { Module } from "../plugins/modules";
import { GuideAddress } from "@shikanime-studio/foundation/guide/address";
import { Spot } from "@shikanime-studio/guide";
import { joinedTool } from "../workspace/joined-tools";
import { searchOf } from "../workspace/workspaces";

/** Where the guide of each module, tool and panel is. */

const panel = (part: string): Spot.Spot => ({ path: "panels", part });

/**
 * The pages about what Fade has beside its modules, by the id of the tool or
 * the panel. Those with null say all there is to know themselves.
 */
export const GuidePages: Readonly<Record<string, Spot.Spot | null>> = {
  ...{ info: null, camera: null, files: null },
  heal: { path: "heal" },
  reshape: { path: "shape" },
  ...{ step: panel("steps"), steps: panel("steps") },
  versions: panel("versions"),
  presets: panel("presets"),
  ownEffects: panel("your-effects"),
  histogram: panel("levels"),
  waveform: panel("waveform"),
  parade: panel("parade"),
  vectorscope: panel("vectorscope"),
  project: panel("project"),
  drive: panel("drive"),
  filter: panel("filter"),
  code: { path: "add-effects", part: "write-an-effect" },
  export: { path: "export" },
  ask: { path: "ask" },
  troubleshooting: { path: "troubleshooting" },
};

/** The guides that modules of one kind share, each beside the code of those. */
export const SharedGuides = [
  "people",
  "previews",
  "watermark",
  "export-formats",
  "connected-assistants",
  "answers-in-ask",
  "keys-of-other-apps",
] as const;
export type SharedGuide = (typeof SharedGuides)[number];

/** The part of the page of a module that is its guide. `vite.config.ts` too. */
export const GuidePart = "guide";

/** The guide of a module, which is a part of its page under Modules. */
export const moduleGuideAddress = (
  module: string,
  workspace?: string,
): string =>
  `/modules/${encodeURIComponent(module)}${searchOf(workspace)}#${GuidePart}`;

/**
 * The guide of what has this id in the editor. A tool that several modules are
 * joined in has that of the first one, which leads to the others.
 */
export function guideOf(id: string, workspace?: string): string | undefined {
  if (!Object.hasOwn(GuidePages, id)) {
    return moduleGuideAddress(joinedTool(id)?.parts[0] ?? id, workspace);
  }
  const spot = GuidePages[id];
  return spot ? Spot.toAddress(GuideAddress, spot) : undefined;
}

/** What the guide that was written for a module goes by, for one of Fade's. */
export function writtenGuideOf(module: Module): string | undefined {
  if (module._tag === "part") return module.guide;
  return module._tag === "tool" ? module.id : undefined;
}
