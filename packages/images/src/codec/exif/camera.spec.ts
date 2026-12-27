import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { cameraOf } from "./camera";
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

const text = fc.string();
const number = fc.double({ noNaN: true, noDefaultInfinity: true });
const kinds = {
  make: { tagId: MakeTagId, right: text, wrong: number },
  model: { tagId: ModelTagId, right: text, wrong: number },
  lens: { tagId: LensModelTagId, right: text, wrong: number },
  iso: { tagId: ISOTagId, right: number, wrong: text },
  aperture: { tagId: FNumberTagId, right: number, wrong: text },
  exposureSeconds: { tagId: ExposureTimeTagId, right: number, wrong: text },
  focalLengthMm: { tagId: FocalLengthTagId, right: number, wrong: text },
  takenAt: { tagId: DateTimeOriginalTagId, right: text, wrong: number },
};
const known = new Set(Object.values(kinds).map(({ tagId }) => tagId));
const others = fc.array(
  fc.record({
    tagId: fc.nat(0xffff).filter((id) => !known.has(id)),
    value: fc.anything(),
  }),
);

describe("cameraOf", () => {
  it.each(Object.entries(kinds))(
    "tells the %s, and nothing of what it does not know",
    async (name, { tagId, right }) => {
      await fc.assert(
        fc.property(others, right, (tags, value) => {
          const { [name]: told, ...rest } = Object.fromEntries(
            Object.entries(cameraOf([...tags, { tagId, value }])),
          );
          expect(told).toBe(value);
          expect(Object.values(rest).every((one) => one === undefined)).toBe(
            true,
          );
        }),
      );
    },
  );

  it.each(Object.entries(kinds))(
    "leaves out a %s that a damaged file has wrong",
    async (_, { tagId, wrong }) => {
      const nothing = fc.constantFrom(null, undefined, Number.NaN, Infinity);
      await fc.assert(
        fc.property(fc.oneof(wrong, nothing), (value) => {
          const told = Object.values(cameraOf([{ tagId, value }]));
          expect(told.every((one) => one === undefined)).toBe(true);
        }),
      );
    },
  );
});
