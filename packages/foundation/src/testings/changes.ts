import type { Change, Day } from "../whats-new/change";
import type { Plan } from "../whats-new/plan";
import * as fc from "fast-check";
import { stages } from "../whats-new/plan";

const DayMs = 86_400_000;

const two = (value: number) => String(value).padStart(2, "0");

const dayAt = (days: number): Day => {
  const date = new Date(days * DayMs);
  return `${date.getUTCFullYear()}-${two(date.getUTCMonth() + 1)}-${two(date.getUTCDate())}`;
};

/** Any day from 2024 to 2033. */
export const day = fc
  .integer({ min: Date.UTC(2024) / DayMs, max: Date.UTC(2034) / DayMs - 1 })
  .map(dayAt);

// Without the letters of "ask", which is a fault of its own.
const text = fc.stringMatching(/^[a-j]{1,9}( [a-j]{1,9}){0,3}$/);
const words = fc.record({ title: text, text });

const said = fc.record({ en: words, fr: words, ja: words });

const picture = fc.record({
  src: fc.webPath(),
  alt: fc.record({ en: text, fr: text, ja: text }),
});

export const change: fc.Arbitrary<Change> = fc.record(
  { doneOn: day, words: said, picture },
  { requiredKeys: ["doneOn", "words"] },
);

export const plan: fc.Arbitrary<Plan> = fc.record({
  stage: fc.constantFrom(...stages),
  words: said,
});
