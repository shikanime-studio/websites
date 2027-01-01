import { LifetimesInDays } from "@shikanime-studio/transfert-sdk/details";
import { MaxFileBytes } from "@shikanime-studio/transfert-sdk/transfer";
import { Option, Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { usualZips } from "../testings/policy";
import { canZip, expiryDate, UploadIntentSchema } from "./transfert";

describe("expiryDate", () => {
  it("is as many days later as were chosen, or seven", async () => {
    const date = fc.date({ noInvalidDate: true, max: new Date("2200-01-01") });
    await fc.assert(
      fc.property(
        date,
        fc.option(fc.constantFrom(...LifetimesInDays), { nil: undefined }),
        (now, days) => {
          const later = expiryDate(now, days).getTime() - now.getTime();
          expect(later).toBe((days ?? 7) * 24 * 60 * 60 * 1000);
        },
      ),
    );
  });
});

describe("uploadIntentSchema", () => {
  const takes = (files: unknown) =>
    Option.isSome(Schema.decodeUnknownOption(UploadIntentSchema)({ files }));

  it("takes files with a name that are not too large", async () => {
    const size = fc.oneof(
      fc.integer({ min: -1, max: MaxFileBytes + 1 }),
      fc.constantFrom(-1, 0, 1, 1.5, MaxFileBytes, MaxFileBytes + 1),
    );
    await fc.assert(
      fc.property(fc.nat(260), size, (length, size) => {
        const isTaken =
          length >= 1 &&
          length <= 255 &&
          Number.isInteger(size) &&
          size >= 1 &&
          size <= MaxFileBytes;
        expect(takes([{ filename: "x".repeat(length), size }])).toBe(isTaken);
      }),
    );
  });

  it("has no limit for the size of a file that stays in Boites", async () => {
    await fc.assert(
      fc.property(fc.uuid(), fc.maxSafeInteger(), (revision, size) => {
        const file = { filename: "film.mov", size };
        expect(takes([{ ...file, revision }])).toBe(size >= 1);
        expect(takes([{ ...file, revision: "here" }])).toBe(false);
      }),
    );
  });

  it("takes 1 to 50 of them", async () => {
    await fc.assert(
      fc.property(fc.nat(60), (count) => {
        const files = Array.from({ length: count }).fill({
          filename: "photo.jpg",
          size: 1,
        });
        expect(takes(files)).toBe(count >= 1 && count <= 50);
      }),
    );
  });
});

describe("canZip", () => {
  const file = fc.record({
    sizeBytes: fc.nat({ max: MaxFileBytes }),
    storedIn: fc.constantFrom("bucket", "boites"),
  });

  it("takes all that came from a device, and nothing larger", async () => {
    await fc.assert(
      fc.property(fc.array(file, { maxLength: 50 }), (files) => {
        const total = files.reduce((sum, { sizeBytes }) => sum + sizeBytes, 0);
        const own = files.filter(({ storedIn }) => storedIn === "bucket");
        if (total > MaxFileBytes) {
          expect(canZip(files, usualZips)).toBe(false);
        } else expect(canZip(own, usualZips)).toBe(true);
      }),
    );
  });

  it("takes as many files of Boites as it is told", async () => {
    const few = fc.nat({ max: 20 });
    await fc.assert(
      fc.property(few, few, (count, mostFromBoites) => {
        const files = Array.from({ length: count }, () => ({
          ...{ sizeBytes: 1, storedIn: "boites" },
        }));
        expect(canZip(files, { mostFromBoites })).toBe(count <= mostFromBoites);
      }),
    );
  });
});
