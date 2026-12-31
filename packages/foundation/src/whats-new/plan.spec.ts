import * as fc from "fast-check";
import { expect, it } from "vitest";
import { plan } from "../testings/changes";
import { plansIn, stages } from "./plan";

it("tells every plan once, in its stage and its order", async () => {
  await fc.assert(
    fc.property(fc.array(plan, { maxLength: 12 }), (all) => {
      const told = stages.flatMap((stage) => plansIn(all, stage));
      expect(told).toHaveLength(all.length);
      for (const stage of stages) {
        expect(plansIn(all, stage)).toEqual(
          all.filter((one) => one.stage === stage),
        );
      }
    }),
  );
});
