// @vitest-environment node
import { Unfit } from "@shikanime-studio/sorties-sdk/contract";
import { Exit } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as schema from "../../schema";
import { refusalIn, studio, TOKEN } from "../../testings/sorties";
import { createSortie } from "./new-sortie";

const word = fc.stringMatching(/^[a-z]{2,8}$/);
const asked = {
  title: "Picnic",
  description: "",
  locationName: "",
  locationAddress: "",
  timezone: "Europe/Paris",
  guests: [],
};

describe("a new sortie", () => {
  it("is one of who made it, however often it is sent", async () => {
    await fc.assert(
      fc.asyncProperty(
        word,
        fc.integer({ min: 1, max: 3 }),
        async (title, times) => {
          const { db, run, told } = await studio();
          const input = { ...asked, title, shareToken: TOKEN };
          for (let time = 0; time < times; time += 1) {
            const exit = await run(createSortie("client", input));
            expect(Exit.isSuccess(exit) && exit.value).toMatchObject({
              title,
              shareToken: TOKEN,
              status: "planning",
            });
          }
          expect(await db.select().from(schema.sorties)).toMatchObject([
            { title, ledBy: "client", requestedBy: "client" },
          ]);
          expect(told).toEqual([]);
        },
      ),
      { numRuns: 15 },
    );
  });

  it("is none without a title", async () => {
    const { db, run } = await studio();
    await fc.assert(
      fc.asyncProperty(fc.stringMatching(/^[ \t]{0,4}$/), async (title) => {
        const exit = await run(createSortie("client", { ...asked, title }));
        expect(refusalIn(exit)).toEqual(new Unfit({ field: "title" }));
      }),
      { numRuns: 10 },
    );
    expect(await db.select().from(schema.sorties)).toEqual([]);
  });
});
