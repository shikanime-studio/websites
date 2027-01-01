import type { CropParams, FoundPeople, Size } from "@shikanime-studio/images";
import type { Blemish } from "@shikanime-studio/people";
import type { AutocropPolicy } from "../policy";
import type { Aspect } from "./crop";
import { frameCrop, PhotoParts } from "@shikanime-studio/images";
import { Schema } from "effect";
import { ratioOf } from "./crop";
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
}

/** Makes people transparent: what stands or leans on purpose says nothing. */
export function withoutPeople(
  { width, height, data }: Blemish.Picture,
  people: FoundPeople | null,
): Blemish.Picture {
  const left = new Uint8ClampedArray(data);
  if (!people || people.count === 0) return { width, height, data: left };
  const backdrop = PhotoParts.indexOf("backdrop") * people.people.length;
  for (let y = 0; y < height; y++) {
    const row = Math.floor((y / height) * people.height) * people.width;
    for (let x = 0; x < width; x++) {
      const column = Math.floor((x / width) * people.width);
      if (people.parts[backdrop + row + column]! > 127) continue;
      left[(y * width + x) * 4 + 3] = 0;
    }
  }
  return { width, height, data: left };
}

/** The crop of a photo that suits what is in it. Its quarter turns stay. */
export function autocropOf(
  before: CropParams,
  { photo, people, tilt }: Found,
  { shape, close, straightens }: Autocrop,
  limits: AutocropPolicy,
): CropParams {
  const upright = before.mirrored === 1 ? tilt : tilt && -tilt;
  const angle = straightens && upright !== null ? upright : before.angle;
  const crop = { ...before, angle };
  const whole = { left: 0, top: 0, right: 0, bottom: 0 };
  const ratio = ratioOf(shape, frameCrop(photo, { ...crop, ...whole }).size);
  return {
    ...crop,
    ...framePeople({ people, photo, crop, close, ratio }, limits),
  };
}
