import type { Finding } from "./checks";
import type { Feature } from "./features";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { adviceAtom, brokenAtom, findingAtom } from "./compatibility-atoms";
import { Features, VitalFeatures } from "./features";

/** A page in a browser that lacks these features. */
const pageWithout = (lacking: readonly Feature[]) =>
  makeRegistry({
    initialValues: [
      ...Features.map((feature) => {
        const finding: Finding = lacking.includes(feature)
          ? { isWorking: false, advice: "compat.noAnswer" }
          : { isWorking: true };
        return [findingAtom(feature), AsyncResult.success(finding)] as const;
      }),
    ],
  });

it("tells of what matters and does not work, and what helps", async () => {
  await fc.assert(
    fc.property(fc.subarray([...Features]), (lacking) => {
      const page = pageWithout(lacking);
      expect(page.get(brokenAtom)).toEqual(
        VitalFeatures.filter((one) => lacking.includes(one)),
      );
      for (const feature of Features)
        expect(page.get(adviceAtom(feature))).toBe(
          lacking.includes(feature) ? "compat.noAnswer" : null,
        );
    }),
  );
});
