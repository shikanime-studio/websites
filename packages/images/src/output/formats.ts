import type { ColorSpaceId } from "./color-space";
import type { Resize } from "./resize";
import { Schema } from "effect";
import * as Num from "effect/Number";
import { ColorSpaceIdSchema } from "./color-space";
import { FullSize, ResizeSchema } from "./resize";

/** The kinds of file that photos leave as, and what each of them can hold. */

export const ExportFormatSchema = Schema.Literals([
  "image/jpeg",
  "image/jxl",
  "image/avif",
  "image/tiff",
  "image/png",
  "image/webp",
]);
export type ExportFormat = typeof ExportFormatSchema.Type;

/** Bits for each color of a pixel. 32 is for numbers with a fraction. */
export const DepthSchema = Schema.Literals([8, 10, 12, 16, 32]);
export type Depth = typeof DepthSchema.Type;

/** `high` keeps what is brighter than white (HDR). */
export const LightRangeSchema = Schema.Literals(["standard", "high"]);
export type LightRange = typeof LightRangeSchema.Type;

/** Whether some of a photo may be lost for a smaller file. */
export const LossSchema = Schema.Literals(["some", "none"]);
export type Loss = typeof LossSchema.Type;

/** What a file says of how the photo was taken: `rights` is only by whom. */
export const NotesSchema = Schema.Literals(["all", "rights", "none"]);
export type Notes = typeof NotesSchema.Type;

/** How much sharper it is made for where it is looked at. */
export const SharpeningSchema = Schema.Literals([
  ...(["none", "low", "standard", "high"] as const),
]);
export type Sharpening = typeof SharpeningSchema.Type;

/** Whether each step is in the file by itself too, or only what all make. */
export const LayersSchema = Schema.Literals(["none", "steps"]);
export type Layers = typeof LayersSchema.Type;

/** How a photo leaves the editor. What a format can't do is left out of it. */
export const ExportOptionsSchema = Schema.Struct({
  type: ExportFormatSchema,
  /** From 0 to 1, where some may be lost. */
  quality: Schema.Finite,
  /** All pixels there are when left out. */
  resize: Schema.optional(ResizeSchema),
  /** The most pixels along the longest side, for those who say no more. */
  longEdge: Schema.optional(Schema.Finite),
  /** Pixels to an inch on paper. It changes nothing in the photo. */
  resolution: Schema.optional(Schema.Finite),
  notes: Schema.optional(NotesSchema),
  sharpening: Schema.optional(SharpeningSchema),
  depth: Schema.optional(DepthSchema),
  space: Schema.optional(ColorSpaceIdSchema),
  range: Schema.optional(LightRangeSchema),
  /** Stops above white that a high range has room for. */
  headroom: Schema.optional(Schema.Finite),
  loss: Schema.optional(LossSchema),
  layers: Schema.optional(LayersSchema),
});
export type ExportOptions = typeof ExportOptionsSchema.Type;

/** What there is to choose from, with what is taken without a choice first. */
export interface Choices {
  readonly depths: readonly [Depth, ...Depth[]];
  readonly spaces: readonly [ColorSpaceId, ...ColorSpaceId[]];
}

export interface FormatAbilities {
  readonly standard: Choices;
  /** `null` for one that has nothing above white. */
  readonly high: Choices | null;
  readonly losses: readonly [Loss, ...Loss[]];
  /** Not in a high range, whichever format it is. */
  readonly layers: readonly [Layers, ...Layers[]];
}

export const formats: Readonly<Record<ExportFormat, FormatAbilities>> = {
  "image/jpeg": {
    standard: { depths: [8], spaces: ["srgb", "display-p3", "adobe-rgb"] },
    // A gain map beside a photo that every program can show.
    high: { depths: [8], spaces: ["display-p3", "srgb"] },
    losses: ["some"],
    layers: ["none"],
  },
  "image/jxl": {
    standard: {
      depths: [10, 8, 12, 16],
      spaces: ["srgb", "display-p3", "adobe-rgb", "rec2020", "prophoto"],
    },
    high: { depths: [12, 10, 16], spaces: ["rec2020", "display-p3", "srgb"] },
    losses: ["some", "none"],
    layers: ["none"],
  },
  "image/avif": {
    standard: {
      depths: [10, 8, 12],
      spaces: ["srgb", "display-p3", "rec2020"],
    },
    high: { depths: [10, 12], spaces: ["rec2020", "display-p3", "srgb"] },
    losses: ["some"],
    layers: ["none"],
  },
  "image/tiff": {
    standard: {
      depths: [16, 8],
      spaces: ["srgb", "display-p3", "adobe-rgb", "rec2020", "prophoto"],
    },
    high: { depths: [32], spaces: ["rec2020", "display-p3", "srgb"] },
    losses: ["none"],
    layers: ["none", "steps"],
  },
  "image/png": {
    standard: {
      depths: [8, 16],
      spaces: ["srgb", "display-p3", "adobe-rgb", "rec2020", "prophoto"],
    },
    high: { depths: [16], spaces: ["rec2020", "display-p3", "srgb"] },
    losses: ["none"],
    layers: ["none"],
  },
  "image/webp": {
    standard: { depths: [8], spaces: ["srgb"] },
    high: null,
    losses: ["some"],
    layers: ["none"],
  },
};

/** The stops above white to choose from: as bright as 2 to 16 times white. */
export const Headrooms = [1, 2, 3, 4] as const;
const UsualHeadroom = 2;
/** What printers ask for. */
const UsualResolution = 300;
export const MostResolution = 9999;

/** Everything that a file is made by. */
export interface SettledOptions {
  readonly type: ExportFormat;
  readonly quality: number;
  readonly resize: Resize;
  readonly resolution: number;
  readonly notes: Notes;
  readonly sharpening: Sharpening;
  readonly depth: Depth;
  readonly space: ColorSpaceId;
  readonly range: LightRange;
  readonly headroom: number;
  readonly loss: Loss;
  readonly layers: Layers;
}

const among = <A>(choices: readonly [A, ...A[]], wanted: A | undefined): A =>
  choices.find((choice) => choice === wanted) ?? choices[0];

/** What there is to choose from in a format, in this range. */
export const choicesFor = (type: ExportFormat, range: LightRange): Choices => {
  const { standard, high } = formats[type];
  return range === "high" && high ? high : standard;
};

const byLongEdge = (to: number): Resize => ({ by: "long", to });
const SmallestResize = 0.01;

/**
 * What of these options the format can do, and what is usual for the rest. What
 * someone chose for one format may be nothing that another can do.
 */
export function settleOptions(options: ExportOptions): SettledOptions {
  const { type, quality, longEdge, notes, sharpening, resolution } = options;
  const upTo = longEdge === undefined ? FullSize : byLongEdge(longEdge);
  const { by, to } = options.resize ?? upTo;
  const { high, losses, layers } = formats[type];
  const range = high && options.range === "high" ? "high" : "standard";
  const { depths, spaces } = choicesFor(type, range);
  return {
    ...{ type, range },
    // Someone may be typing a number that is no size yet.
    resize: { by, to: Math.max(SmallestResize, to) },
    resolution: Num.clamp(Math.round(resolution ?? UsualResolution), {
      minimum: 1,
      maximum: MostResolution,
    }),
    notes: notes ?? "all",
    sharpening: sharpening ?? "none",
    quality: Num.clamp(quality, { minimum: 0, maximum: 1 }),
    depth: among(depths, options.depth),
    space: among(spaces, options.space),
    headroom: Num.clamp(options.headroom ?? UsualHeadroom, {
      minimum: Headrooms[0],
      maximum: 4,
    }),
    loss: among(losses, options.loss),
    layers: range === "high" ? "none" : among(layers, options.layers),
  };
}
