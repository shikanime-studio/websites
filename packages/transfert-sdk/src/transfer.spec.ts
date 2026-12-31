import { Schema } from "effect";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { newTransferId, TransferId } from "./transfer";

it("makes an id that Transfert takes, which follows from the bytes", async () => {
  const random = fc.uint8Array({ minLength: 10, maxLength: 10 });
  await fc.assert(
    fc.property(random, (bytes) => {
      const id = newTransferId(() => bytes);
      expect(Schema.is(TransferId)(id)).toBe(true);
      expect(newTransferId(() => bytes)).toBe(id);
    }),
  );
});
