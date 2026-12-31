import { SortieNotFound } from "@shikanime-studio/sorties-sdk/contract";
// @vitest-environment node
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as schema from "../../schema";
import { personOf, planned, refusalIn, TOKEN } from "../../testings/sorties";
import { joinByLink } from "./joining";

describe("the link of a sortie", () => {
  it("brings someone once, however often they use it", async () => {
    await fc.assert(
      fc.asyncProperty(fc.integer({ min: 1, max: 4 }), async (times) => {
        const { db, run } = await planned();
        for (let time = 0; time < times; time += 1) {
          await run(joinByLink(personOf("stranger"), TOKEN));
        }
        const all = await db.select().from(schema.sortieAttendees);
        expect(all.map(({ userId }) => userId)).toEqual(["guest", "stranger"]);
      }),
      { numRuns: 8 },
    );
  });

  it("that no sortie has says so", async () => {
    const { run } = await planned();
    const other = [...TOKEN].reverse().join("");
    expect(
      refusalIn(await run(joinByLink(personOf("stranger"), other))),
    ).toEqual(new SortieNotFound());
  });
});
