import type { Finding } from "./checks";
import type { Feature } from "./features";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { beforeEach, expect, it } from "vitest";
import { settingsAtom } from "../settings";
import {
  findingAtom,
  warningsAtom,
  warningWordsAtom,
} from "./compatibility-atoms";
import { Features, VitalFeatures } from "./features";

beforeEach(() => localStorage.clear());

/** A page in a browser that lacks these features. */
const pageWithout = (lacking: readonly Feature[], warningsSeen?: string[]) =>
  makeRegistry({
    initialValues: [
      [settingsAtom, { warningsSeen }],
      ...Features.map((feature) => {
        const finding: Finding = lacking.includes(feature)
          ? { isWorking: false, advice: "compat.noAnswer" }
          : { isWorking: true };
        return [findingAtom(feature), AsyncResult.success(finding)] as const;
      }),
    ],
  });

it("warns of what matters and does not work, until it is waved away", async () => {
  const some = fc.subarray([...Features]);
  await fc.assert(
    fc.property(some, some, (lacking, later) => {
      const page = pageWithout(lacking);
      const vital = VitalFeatures.filter((one) => lacking.includes(one));
      expect(page.get(warningsAtom)).toEqual(vital);
      expect(page.get(warningWordsAtom)).toEqual(
        vital.flatMap((one) => [`compat.${one}.broken`, "compat.noAnswer"]),
      );

      page.set(warningsAtom, undefined);
      expect(page.get(warningsAtom)).toEqual([]);

      // What breaks after that is news.
      const seen = page.get(settingsAtom).warningsSeen;
      const next = pageWithout(later, [...(seen ?? [])]);
      expect(next.get(warningsAtom)).toEqual(
        VitalFeatures.filter(
          (one) => later.includes(one) && !vital.includes(one),
        ),
      );
    }),
  );
});
