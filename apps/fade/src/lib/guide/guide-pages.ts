import type { Module } from "../plugins/modules";
import { GuideAddress } from "@shikanime-studio/foundation/guide/address";
import { Spot } from "@shikanime-studio/guide";

/** Where the guide tells of each module, tool and panel. */

const tool = (page: string, part?: string): Spot.Spot => ({
  path: `tools/${page}`,
  part,
});
const panel = (part: string) => tool("panels", part);

export const TroubleshootingPage: Spot.Spot = {
  path: "troubleshooting",
  part: "see-what-is-slow-or-went-wrong",
};

/**
 * By the id of a tool, a panel or a module that Fade comes with. Those with
 * null say all there is to know themselves. Tests make sure that none is
 * missing, and that each page and its heading are there in every language.
 */
export const GuidePages: Readonly<Record<string, Spot.Spot | null>> = {
  ...{ info: null, camera: null, files: null },
  crop: tool("crop"),
  lens: tool("lens"),
  light: tool("light"),
  ...{ colors: tool("color"), color: tool("color") },
  colorTone: tool("color", "color-tone"),
  curve: tool("curve"),
  ...{ mix: tool("color-mixer"), mixer: tool("color-mixer") },
  saturation: tool("color-mixer", "saturation-curves"),
  ...{ grade: tool("color-wheels"), wheels: tool("color-wheels") },
  channels: tool("color-wheels", "rgb-mixer"),
  complexion: tool("skin-and-eyes"),
  skin: tool("skin-and-eyes", "skin"),
  whiten: tool("skin-and-eyes", "whiten"),
  makeup: tool("makeup"),
  hair: tool("hair-and-clothes"),
  recolor: tool("hair-and-clothes", "recolor"),
  fabric: tool("hair-and-clothes", "fabric"),
  wig: tool("hair-and-clothes", "wig"),
  figure: tool("face-and-body"),
  face: tool("face-and-body", "face-shape"),
  body: tool("face-and-body", "body-shape"),
  heal: tool("heal"),
  reshape: tool("shape"),
  aifill: tool("fill"),
  detail: tool("detail"),
  presence: tool("detail", "presence"),
  sharpen: tool("detail", "sharpening"),
  noise: tool("detail", "noise-reduction"),
  film: tool("vignette-and-grain"),
  vignette: tool("vignette-and-grain", "vignette"),
  grain: tool("vignette-and-grain", "grain"),
  backdrop: tool("backdrop"),
  relight: tool("relight"),
  pixelSort: tool("pixel-sort"),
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
  troubleshooting: TroubleshootingPage,
};

/** The headings about the parts that don't change how a photo looks. */
export const PartHeadings = [
  "people",
  "previews",
  "watermark",
  "export-formats",
  "connected-assistants",
  "answers-in-ask",
  "keys-of-other-apps",
] as const;

export const partPage = (part: (typeof PartHeadings)[number]): Spot.Spot =>
  tool("other-modules", part);

/** A page that Fade makes of what the module itself says. */
const madePage = (module: string): Spot.Spot => ({
  path: `modules/${encodeURIComponent(module)}`,
});

const addressOf = (spot: Spot.Spot): string =>
  Spot.toAddress(GuideAddress, spot);

/**
 * The guide of what has this id in the editor. What people added goes there by
 * the id that its tool or its panel has.
 */
export function guideOf(id: string): string | undefined {
  const spot = Object.hasOwn(GuidePages, id) ? GuidePages[id] : madePage(id);
  return spot ? addressOf(spot) : undefined;
}

/** The page that was written for a module that Fade comes with. */
export function writtenPageOf(module: Module): Spot.Spot | undefined {
  if (module._tag === "part") return module.guide;
  return module._tag === "tool"
    ? (GuidePages[module.id] ?? undefined)
    : undefined;
}

/** The guide of a module. Every one has a page. */
export const guideOfModule = (module: Module): string =>
  addressOf(writtenPageOf(module) ?? madePage(module.id));
