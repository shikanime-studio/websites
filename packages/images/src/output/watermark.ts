import type { Area } from "../engine/part";
import type { Size } from "../engine/passes/framing";
import { cloned } from "@shikanime-studio/std/cloned";
import { Schema } from "effect";
import * as Num from "effect/Number";

/** A text or a picture that is laid over a finished photo. */

export const AcrossSchema = Schema.Literals(["left", "center", "right"]);
export type Across = typeof AcrossSchema.Type;
export const DownSchema = Schema.Literals(["top", "middle", "bottom"]);
export type Down = typeof DownSchema.Type;

/** The side or corner of the photo that it is at. */
export const AnchorSchema = Schema.Struct({
  across: AcrossSchema,
  down: DownSchema,
});
export type Anchor = typeof AnchorSchema.Type;

/** Letters that every device has some of. */
export const LettersSchema = Schema.Literals(["sans", "serif", "mono"]);
export type Letters = typeof LettersSchema.Type;
export const InkSchema = Schema.Literals(["white", "black"]);
export type Ink = typeof InkSchema.Type;

/** Where it is, and how much of it shows. */
export const LayingSchema = Schema.Struct({
  anchor: AnchorSchema,
  /** The share of the photo that it may fill, from 0 to 1. */
  size: Schema.Finite,
  /** From the sides, as a share of the shortest one. */
  margin: Schema.Finite,
  /** From 0 to 1. */
  opacity: Schema.Finite,
});
export type Laying = typeof LayingSchema.Type;

const TextMark = Schema.TaggedStruct("text", {
  text: Schema.String,
  letters: LettersSchema,
  ink: InkSchema,
});
const PictureMark = Schema.TaggedStruct("picture", {
  picture: cloned((value): value is Blob => value instanceof Blob),
});

export const WatermarkSchema = Schema.Struct({
  shows: Schema.Union([TextMark, PictureMark]),
  ...LayingSchema.fields,
});
export type Watermark = typeof WatermarkSchema.Type;

/** More than this from each side would leave no room between them. */
export const MostMargin = 0.25;

/** From the start of the free room to its end. */
const Shares: Readonly<Record<Across | Down, number>> = {
  ...{ left: 0, center: 0.5, right: 1 },
  ...{ top: 0, middle: 0.5, bottom: 1 },
};

const inShare = Num.clamp({ minimum: 0, maximum: 1 });

/** Where something of these proportions goes on a photo, in whole pixels. */
export function placeWatermark(
  own: Size,
  photo: Size,
  { anchor, size, margin }: Omit<Laying, "opacity">,
): Area {
  const gap = Math.floor(
    Num.clamp(margin, { minimum: 0, maximum: MostMargin }) *
      Math.min(photo.width, photo.height),
  );
  const room = {
    width: Math.max(1, photo.width - 2 * gap),
    height: Math.max(1, photo.height - 2 * gap),
  };
  const scale =
    inShare(size) * Math.min(room.width / own.width, room.height / own.height);
  const fit = (length: number, most: number) =>
    Num.clamp(Math.round(length * scale), { minimum: 1, maximum: most });
  const width = fit(own.width, room.width);
  const height = fit(own.height, room.height);
  return {
    ...{ width, height },
    left: gap + Math.round((room.width - width) * Shares[anchor.across]),
    top: gap + Math.round((room.height - height) * Shares[anchor.down]),
  };
}

/** The anchor that a point of the photo is nearest to, in shares of its sides. */
export const anchorAt = (x: number, y: number): Anchor => {
  const third = (at: number) =>
    Num.clamp(Math.floor(at * 3), { minimum: 0, maximum: 2 });
  return {
    across: AcrossSchema.literals[third(x)]!,
    down: DownSchema.literals[third(y)]!,
  };
};
