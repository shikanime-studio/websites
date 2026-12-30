import { Exit, Schema } from "effect";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { FeedbackMessage, longestFeedback } from "./feedback";

it("takes any text of a fair length, without the space around it", async () => {
  await fc.assert(
    fc.property(
      fc.string({ maxLength: 2 * longestFeedback, size: "max" }),
      (text) => {
        const known = Schema.decodeUnknownExit(FeedbackMessage)(text);
        const { length } = text.trim();
        expect(Exit.isSuccess(known)).toBe(
          length > 0 && length <= longestFeedback,
        );
        if (Exit.isSuccess(known)) expect(known.value).toBe(text.trim());
      },
    ),
  );
});
