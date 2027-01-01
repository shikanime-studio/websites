import type { Trouble } from "../lib/troubleshooting/trouble";
import * as fc from "fast-check";

const text = fc.string({ minLength: 1 });

export const troubles: fc.Arbitrary<Trouble> = fc.record(
  {
    // What a Date can hold.
    at: fc.integer({ min: 0, max: 8.64e15 }),
    text: fc.constantFrom(
      ...["Could not draw the photo", "Could not save the edits"],
      "Fade did not expect this",
    ),
    name: fc.constantFrom("DrawFailed", "TypeError", "StorageFailed"),
    said: text,
    where: fc.constantFrom("a.js:1:2", "b.js:3:4"),
    times: fc.integer({ min: 1, max: 1000 }),
  },
  { requiredKeys: ["at", "text", "times"] },
);
