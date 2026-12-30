import { LifetimesInDays } from "@shikanime-studio/transfert-sdk/details";
import { Option, Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  expiryDate,
  MAX_UPLOAD_SIZE,
  newTransferId,
  TRANSFER_ID_LENGTH,
  UploadIntentSchema,
} from "./transfert";

describe("newTransferId", () => {
  it("is safe in an address, and follows from the random bytes", async () => {
    const random = fc.uint8Array({ minLength: 10, maxLength: 10 });
    await fc.assert(
      fc.property(random, (bytes) => {
        const id = newTransferId(() => bytes);
        expect(id).toMatch(/^[0-9a-z]+$/);
        expect(id).toHaveLength(TRANSFER_ID_LENGTH);
        expect(newTransferId(() => bytes)).toBe(id);
      }),
    );
  });
});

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
      fc.integer({ min: -1, max: MAX_UPLOAD_SIZE + 1 }),
      fc.constantFrom(-1, 0, 1, 1.5, MAX_UPLOAD_SIZE, MAX_UPLOAD_SIZE + 1),
    );
    await fc.assert(
      fc.property(fc.nat(260), size, (length, size) => {
        const isTaken =
          length >= 1 &&
          length <= 255 &&
          Number.isInteger(size) &&
          size >= 1 &&
          size <= MAX_UPLOAD_SIZE;
        expect(takes([{ filename: "x".repeat(length), size }])).toBe(isTaken);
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
