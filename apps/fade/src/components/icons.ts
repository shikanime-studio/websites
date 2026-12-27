import type { Mask } from "@shikanime-studio/images";
import type { LucideIcon } from "lucide-react";
import type { Panel } from "../lib/workspace/panels";
import type { Place, Workspace } from "../lib/workspace/workspaces";
import {
  Aperture,
  ArrowDownWideNarrow,
  Bandage,
  Blend,
  Bookmark,
  Brush,
  Camera,
  ChartColumn,
  ChartSpline,
  Circle,
  ClipboardCopy,
  Cloud,
  Crop,
  Droplet,
  Eclipse,
  FileDown,
  Files,
  Focus,
  Folders,
  Frame,
  GalleryHorizontal,
  Gem,
  Grip,
  History,
  Images,
  Info,
  LoaderPinwheel,
  Palette,
  Pipette,
  Share,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Spline,
  Square,
  SquarePen,
  Sun,
  SwatchBook,
  Triangle,
  Waves,
  Workflow,
  Wrench,
} from "lucide-react";
import { findPlugin } from "../lib/plugins/plugins";

/** One icon for each thing, the same wherever that thing is shown. */

export const WorkspaceIcons: Readonly<Record<Workspace, LucideIcon>> = {
  library: Images,
  frame: Frame,
  color: Palette,
  effects: Sparkles,
  export: Share,
};

export const PlaceIcons: Readonly<Record<Place, LucideIcon>> = {
  library: WorkspaceIcons.library,
  edit: SquarePen,
};

/** The tools that are not a rendering module. */
const ToolIcons = {
  info: Info,
  camera: Camera,
  copy: ClipboardCopy,
  drive: Cloud,
  files: Files,
  project: Folders,
  heal: Bandage,
  step: Workflow,
  presets: Bookmark,
  scopes: ChartColumn,
  export: FileDown,
} as const satisfies Readonly<Record<string, LucideIcon>>;

/** What a rendering module can name as its icon, as Lucide names them. */
const ModuleIcons: ReadonlyMap<string, LucideIcon> = new Map([
  ["aperture", Aperture],
  ["arrow-down-wide-narrow", ArrowDownWideNarrow],
  ["chart-spline", ChartSpline],
  ["crop", Crop],
  ["droplet", Droplet],
  ["eclipse", Eclipse],
  ["focus", Focus],
  ["grip", Grip],
  ["gem", Gem],
  ["loader-pinwheel", LoaderPinwheel],
  ["shuffle", Shuffle],
  ["spline", Spline],
  ["sun", Sun],
  ["swatch-book", SwatchBook],
  ["triangle", Triangle],
  ["waves", Waves],
]);

/** For a module that names none, or one that is not in the list. */
export const SomeModuleIcon = SlidersHorizontal;

/** The icon of a tool, by its id. That of a module is the id of its plugin. */
export function toolIcon(id: string): LucideIcon {
  const icon = findPlugin(id)?.icon;
  if (icon !== undefined) return ModuleIcons.get(icon) ?? SomeModuleIcon;
  return Object.hasOwn(ToolIcons, id)
    ? ToolIcons[id as keyof typeof ToolIcons]
    : SomeModuleIcon;
}

export const ownToolIds = Object.keys(ToolIcons);

/** An overlay, by the part or the colors of the photo that it changes. */
export const LayerIcons: Readonly<Record<Mask["kind"] | "range", LucideIcon>> = {
  all: Square,
  linear: Blend,
  radial: Circle,
  brush: Brush,
  range: Pipette,
};

export const PanelIcons: Readonly<Record<Panel, LucideIcon>> = {
  versions: History,
  steps: Workflow,
  scopes: ChartColumn,
  photos: GalleryHorizontal,
  tools: Wrench,
};
