import type { Finding } from "./checks";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { Features } from "./features";
import { reportOf } from "./report";

const finding: fc.Arbitrary<Finding> = fc.oneof(
  fc.record(
    {
      isWorking: fc.constant(true as const),
      largestSide: fc.integer({ min: 1 }),
    },
    { requiredKeys: ["isWorking"] },
  ),
  fc.constant({ isWorking: false, advice: "compat.noAnswer" } as const),
);
const findings = fc.dictionary(fc.constantFrom(...Features), finding);

it("has one line for each feature, whatever is known by then", async () => {
  await fc.assert(
    fc.property(fc.webUrl(), findings, (userAgent, found) => {
      const [, browser, ...lines] = reportOf(userAgent, found).split("\n");
      expect(browser).toContain(userAgent);
      expect(lines).toHaveLength(Features.length);
      for (const [index, feature] of Features.entries()) {
        const { isWorking } = found[feature] ?? {};
        const answer =
          isWorking === undefined ? "not" : isWorking ? "yes" : "no";
        expect(lines[index]!.split(/[ (]+/).slice(0, 2)).toEqual([
          `${feature}:`,
          answer,
        ]);
      }
    }),
  );
});
