import type { Finding } from "../compatibility/checks";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { findingAtom } from "../compatibility/compatibility-atoms";
import { globalLayer } from "../edits/edits";
import { overlaysAtom } from "../edits/edits-atoms";
import { plugins } from "../plugins/plugins";
import { computes, undrawnAtom } from "./undrawn-atoms";

const ids = plugins.map(({ id }) => id);

it("names what a photo has that computes, where that can't be drawn", async () => {
  await fc.assert(
    fc.property(fc.subarray(ids), fc.boolean(), (used, isWorking) => {
      const modules = Object.fromEntries(
        plugins
          .filter(({ id }) => used.includes(id))
          .map(({ id, params }) => [
            id,
            Object.fromEntries(
              Object.entries(params).map(
                ([name, { default: start, max, min }]) => [
                  name,
                  start === max ? min : max,
                ],
              ),
            ),
          ]),
      );
      const finding: Finding = isWorking
        ? { isWorking }
        : { isWorking, advice: "compat.effects.lacking" };
      const page = makeRegistry({
        initialValues: [
          [overlaysAtom, [{ ...globalLayer, modules }]],
          [findingAtom("effects"), AsyncResult.success(finding)],
        ],
      });
      expect(page.get(undrawnAtom).map(({ id }) => id)).toEqual(
        isWorking
          ? []
          : plugins
              .filter((plugin) => computes(plugin) && used.includes(plugin.id))
              .map(({ id }) => id),
      );
    }),
    { numRuns: 20 },
  );
});
