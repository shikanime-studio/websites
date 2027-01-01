import type { Mask } from "@shikanime-studio/images";
import type { LucideIcon } from "lucide-react";
import type { NewLayerKind } from "./edits/edits";
import type { ScopeId } from "./scopes/scopes";
import type { ToolGroup } from "./workspace/tool-groups";
import type { Workspace } from "./workspace/workspaces";
import {
  Aperture,
  ArrowDownWideNarrow,
  AudioWaveform,
  Bandage,
  Blend,
  Blinds,
  Bookmark,
  Brush,
  Camera,
  ChartArea,
  ChartSpline,
  Cherry,
  Circle,
  ClipboardCopy,
  Cloud,
  CloudFog,
  Columns3,
  Contrast,
  Crop,
  Drama,
  Droplet,
  Droplets,
  Eclipse,
  Eye,
  EyeClosed,
  Feather,
  FileDown,
  Files,
  Flame,
  Flashlight,
  Focus,
  Folders,
  Gem,
  Grid2x2,
  Grip,
  Hand,
  Heart,
  ImagePlus,
  Images,
  Info,
  Lamp,
  LampDesk,
  Laugh,
  Layers,
  LoaderPinwheel,
  Meh,
  Mountain,
  PaintbrushVertical,
  PaintBucket,
  PaintRoller,
  Palette,
  Pencil,
  PencilLine,
  PenLine,
  PersonStanding,
  Pipette,
  Pointer,
  Puzzle,
  Radar,
  Rainbow,
  Rows3,
  ScanEye,
  ScanFace,
  Scissors,
  Share,
  Shirt,
  Shuffle,
  SlidersHorizontal,
  Smile,
  Sparkle,
  Sparkles,
  Spline,
  SprayCan,
  Square,
  Stamp,
  Sun,
  SunDim,
  Sunset,
  SwatchBook,
  Tornado,
  Triangle,
  UserRound,
  Users,
  VenetianMask,
  Wallpaper,
  Wand,
  WandSparkles,
  Waves,
  Wind,
  Workflow,
  Zap,
} from "lucide-react";
import { findPlugin } from "./plugins/plugins";
import { isEditGroup } from "./workspace/workspaces";

/** One icon for each thing, the same wherever that thing is shown. */

export const WorkspaceIcons: Readonly<Record<Workspace, LucideIcon>> = {
  library: Images,
  frame: Crop,
  color: Palette,
  people: Users,
  retouch: Bandage,
  effects: Sparkles,
  export: Share,
};

export const ScopeIcons: Readonly<Record<ScopeId, LucideIcon>> = {
  histogram: ChartArea,
  waveform: AudioWaveform,
  parade: Columns3,
  vectorscope: Radar,
};

/** The tools that are not a rendering module. */
const ToolIcons: ReadonlyMap<string, LucideIcon> = new Map([
  ["info", Info],
  ["camera", Camera],
  ["copy", ClipboardCopy],
  ["drive", Cloud],
  ["files", Files],
  ["project", Folders],
  ["heal", Bandage],
  ["reshape", Pointer],
  ["step", Workflow],
  ["ownEffects", Puzzle],
  ["presets", Bookmark],
  ["actions", Zap],
  ["colors", Droplets],
  ["mix", SwatchBook],
  ["grade", LoaderPinwheel],
  ["complexion", Smile],
  ["hair", Scissors],
  ["figure", PersonStanding],
  ["detail", Triangle],
  ["film", Eclipse],
  ...Object.entries(ScopeIcons),
  ["export", FileDown],
  ["watermark", Stamp],
]);

/** What a rendering module can name as its icon, as Lucide names them. */
const ModuleIcons: ReadonlyMap<string, LucideIcon> = new Map([
  ["aperture", Aperture],
  ["arrow-down-wide-narrow", ArrowDownWideNarrow],
  ["chart-spline", ChartSpline],
  ["cloud-fog", CloudFog],
  ["contrast", Contrast],
  ["crop", Crop],
  ["droplet", Droplet],
  ["droplets", Droplets],
  ["eclipse", Eclipse],
  ["flame", Flame],
  ["focus", Focus],
  ["gem", Gem],
  ["grid-2x2", Grid2x2],
  ["grip", Grip],
  ["lamp", Lamp],
  ["layers", Layers],
  ["loader-pinwheel", LoaderPinwheel],
  ["rows-3", Rows3],
  ["pencil-line", PencilLine],
  ["venetian-mask", VenetianMask],
  ["shirt", Shirt],
  ["shuffle", Shuffle],
  ["paint-bucket", PaintBucket],
  ["paintbrush-vertical", PaintbrushVertical],
  ["smile", Smile],
  ["sparkle", Sparkle],
  ["spline", Spline],
  ["sun", Sun],
  ["sun-dim", SunDim],
  ["sunset", Sunset],
  ["swatch-book", SwatchBook],
  ["tornado", Tornado],
  ["triangle", Triangle],
  ["wallpaper", Wallpaper],
  ["wand", Wand],
  ["wand-sparkles", WandSparkles],
  ["waves", Waves],
  ["zap", Zap],
]);

/** For a module that names none, or one that is not in the list. */
export const SomeModuleIcon: LucideIcon = SlidersHorizontal;

/** The icon of a tool, by its id. That of a module is the id of its plugin. */
export function toolIcon(id: string): LucideIcon {
  const icon = findPlugin(id)?.icon;
  const known = icon === undefined ? ToolIcons.get(id) : ModuleIcons.get(icon);
  return known ?? SomeModuleIcon;
}

/** The icon of a group: its own, or that of its first tool. */
export const groupIcon = ({ id, tools: [first = ""] }: ToolGroup): LucideIcon =>
  isEditGroup(id) ? WorkspaceIcons[id] : toolIcon(first);

export const ownToolIds = [...ToolIcons.keys()];

/** An overlay, by the part or the colors of the photo that it changes. */
export const LayerIcons: Readonly<
  Record<Mask["kind"] | NewLayerKind, LucideIcon>
> = {
  ...{ all: Square, whole: Square },
  linear: Blend,
  radial: Circle,
  brush: Brush,
  people: Users,
  skin: ScanFace,
  eyes: ScanEye,
  teeth: Laugh,
  neck: UserRound,
  ...{ hands: Hand, nails: Gem },
  redeyes: Flashlight,
  creases: Shirt,
  backdropcreases: Blinds,
  undereyes: EyeClosed,
  lips: Heart,
  blush: Cherry,
  eyeshadow: Feather,
  brows: Pencil,
  haircolor: Scissors,
  clothescolor: PaintRoller,
  eyecolor: Eye,
  eyeliner: PenLine,
  contour: Drama,
  wigshine: SprayCan,
  flyaways: Wind,
  hairline: Rainbow,
  relight: LampDesk,
  faceshape: Meh,
  bodyshape: PersonStanding,
  backdrop: Mountain,
  blur: Droplets,
  range: Pipette,
  aifill: ImagePlus,
};
