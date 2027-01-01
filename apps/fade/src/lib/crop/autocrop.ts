import type {
  CropParams,
  FoundPeople,
  LensCorrection,
  Size,
} from "@shikanime-studio/images";
import type { Blemish } from "@shikanime-studio/people";
import type { AutocropPolicy } from "../policy";
import type { Aspect } from "./crop";
import type { Closeness } from "./frame-people";
import { frameCrop } from "@shikanime-studio/images";
import { coverOfPeople } from "@shikanime-studio/images/people";
import { Schema } from "effect";
import { onlyWhere } from "../people/only-where";
import { Aspects, fitRatio, ratioOf, sameSides } from "./crop";
import { Closenesses, framePeople } from "./frame-people";

/** Crops a photo by itself, by its lines and the people in it. */

/** What is kept of what someone wants of it, for the next shoot. */
export const AutocropSchema = Schema.Struct({
  close: Schema.Literals(Closenesses),
  straightens: Schema.Boolean,
});
export type AutocropChoice = typeof AutocropSchema.Type;

/** All that is wanted, with the shape that crops have now. */
export interface Autocrop extends AutocropChoice {
  readonly shape: Aspect;
}

export const usualAutocrop: AutocropChoice = {
  ...{ close: "all", straightens: true },
};

/** What was found in a photo, whatever its edits are. */
export interface Found {
  readonly photo: Size;
  readonly people: FoundPeople | null;
  /** How far it leans clockwise, in degrees, if that could be told. */
  readonly tilt: number | null;
  /** What is undone of what its lens did. */
  readonly lens?: LensCorrection | undefined;
}

const Whole = { left: 0, top: 0, right: 0, bottom: 0 };

/** Makes people transparent: what stands or leans on purpose says nothing. */
export const withoutPeople = (
  picture: Blemish.Picture,
  people: FoundPeople | null,
): Blemish.Picture =>
  !people || people.count === 0
    ? picture
    : onlyWhere(picture, {
        ...{ width: people.width, height: people.height },
        cover: coverOfPeople(people, { person: null, parts: ["backdrop"] }),
      });

/** The crop turned against how the photo leans. What it cuts off stays. */
export function leveled(before: CropParams, tilt: number | null): CropParams {
  if (tilt === null) return before;
  return { ...before, angle: before.mirrored === 1 ? tilt : 0 - tilt };
}

/** The crop cut to a shape, as near to where it was as fits. */
export function reshaped(
  before: CropParams,
  photo: Size,
  shape: Aspect,
): CropParams {
  const ratio = ratioOf(shape, frameCrop(photo, { ...before, ...Whole }).size);
  return ratio === null ? before : { ...before, ...fitRatio(before, ratio) };
}

/** The crop of a photo that suits what is in it. Its quarter turns stay. */
export function autocropOf(
  before: CropParams,
  { photo, people, tilt, lens }: Found,
  { shape, close, straightens }: Autocrop,
  limits: AutocropPolicy,
): CropParams {
  const crop = straightens ? leveled(before, tilt) : before;
  const ratio = ratioOf(shape, frameCrop(photo, { ...crop, ...Whole }).size);
  return {
    ...crop,
    ...framePeople({ people, photo, lens, crop, close, ratio }, limits),
  };
}

/** A framing by the people in a photo, and the shape that it has. */
export interface PeopleFraming {
  readonly close: Closeness;
  readonly shape: Aspect;
}

const framings = (shapes: readonly Aspect[], first: Closeness) =>
  [first, ...Closenesses]
    .filter((close) => close !== "all")
    .flatMap((close) => shapes.map((shape) => ({ close, shape })));

/**
 * The framing that makes this very crop, if one does. Two of them can come to
 * the same: then it is the first one.
 */
export const framingIn = (
  crop: CropParams,
  { photo, people, lens }: Found,
  { shapes, first }: { shapes: readonly Aspect[]; first: Closeness },
  limits: AutocropPolicy,
): PeopleFraming | null =>
  (people &&
    framings(shapes, first).find((wanted) =>
      sameSides(
        crop,
        autocropOf(
          crop,
          { photo, people, lens, tilt: null },
          { ...wanted, straightens: false },
          limits,
        ),
      ),
    )) ??
  null;

/**
 * The crop once the photo is level, and its walls are upright if `lens` is what
 * does that. Who was framed by it stays so.
 */
export function levelCropOf(
  before: CropParams,
  found: Found,
  limits: AutocropPolicy,
  lens = found.lens,
): CropParams {
  // A square crop of an almost square photo could also have the photo's shape.
  const wanted = { shapes: Aspects, first: "body" } as const;
  const framing = framingIn(before, found, wanted, limits);
  return framing
    ? autocropOf(
        before,
        { ...found, lens },
        { ...framing, straightens: true },
        limits,
      )
    : leveled(before, found.tilt);
}
