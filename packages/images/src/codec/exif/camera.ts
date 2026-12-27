import type { ExifTagEntry } from "./exif";
import { Predicate } from "effect";
import {
  DateTimeOriginalTagId,
  ExposureTimeTagId,
  FNumberTagId,
  FocalLengthTagId,
  ISOTagId,
  LensModelTagId,
  MakeTagId,
  ModelTagId,
} from "./exif";

const isFinite = (value: unknown): value is number => Number.isFinite(value);

/**
 * How a photo was taken. A damaged file can say anything, so what is not of its
 * kind is left out, as are all tags not named here, such as where it was taken.
 */
export function cameraOf(tags: readonly ExifTagEntry[]) {
  const read = <A>(id: number, is: (value: unknown) => value is A) =>
    tags.map(({ tagId, value }) => (tagId === id ? value : undefined)).find(is);
  return {
    make: read(MakeTagId, Predicate.isString),
    model: read(ModelTagId, Predicate.isString),
    lens: read(LensModelTagId, Predicate.isString),
    iso: read(ISOTagId, isFinite),
    aperture: read(FNumberTagId, isFinite),
    exposureSeconds: read(ExposureTimeTagId, isFinite),
    focalLengthMm: read(FocalLengthTagId, isFinite),
    takenAt: read(DateTimeOriginalTagId, Predicate.isString),
  };
}
