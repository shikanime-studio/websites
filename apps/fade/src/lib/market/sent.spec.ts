import { VersionStates } from "@shikanime-studio/fade-sdk/shared-module";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { hasLink, nextAudience } from "./sent";

const number = fc.option(fc.integer({ min: 1 }));
const sent = fc.record({
  ...{ shown: number, linked: number },
  state: fc.constantFrom(...VersionStates),
});

it("offers by link what nobody asked the studio to look at", async () => {
  expect(nextAudience(undefined)).toBe("link");
  await fc.assert(
    fc.property(sent, (one) => {
      const audience = nextAudience(one);
      if (one.linked !== null) expect(audience).toBe("link");
      // The server refuses a link beside the marketplace.
      if (one.shown !== null && one.linked === null) {
        expect(audience).toBe("market");
      }
    }),
  );
});

it("has a link as long as there is a version behind it", async () => {
  await fc.assert(
    fc.property(sent, (one) => {
      expect(hasLink({ ...one, shown: null, linked: null })).toBe(false);
      expect(hasLink(one)).toBe([one.shown, one.linked].some(Number.isInteger));
    }),
  );
});
