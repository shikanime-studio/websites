import {
  DetailsSchema,
  LifetimesInDays,
  MAX_MESSAGE_LENGTH,
  MAX_PASSWORD_LENGTH,
  MAX_TITLE_LENGTH,
} from "@shikanime-studio/transfert-sdk/details";
import { Schema } from "effect";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { detailsOf, isPasswordShort } from "./draft";

it("gives details that the server takes, unless the password is short", async () => {
  const draft = fc.record({
    title: fc.string({ maxLength: MAX_TITLE_LENGTH }),
    message: fc.string({ maxLength: MAX_MESSAGE_LENGTH }),
    password: fc.string({ maxLength: MAX_PASSWORD_LENGTH }),
    days: fc.option(fc.constantFrom(...LifetimesInDays)),
    recipients: fc.record({
      added: fc.constant([]),
      typing: fc.string(),
    }),
  });
  const isTaken = Schema.is(DetailsSchema);
  await fc.assert(
    fc.property(draft, (draft) => {
      expect(isTaken(detailsOf(draft))).toBe(!isPasswordShort(draft));
    }),
  );
});
