import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { expiryDate, newTransferId, TRANSFER_ID_LENGTH } from "./transfert";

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
  it("is seven days later", async () => {
    const date = fc.date({ noInvalidDate: true, max: new Date("2200-01-01") });
    await fc.assert(
      fc.property(date, (now) => {
        const later = expiryDate(now).getTime() - now.getTime();
        expect(later).toBe(7 * 24 * 60 * 60 * 1000);
      }),
    );
  });
});
