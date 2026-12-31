import { Unfit } from "@shikanime-studio/sorties-sdk/contract";
// @vitest-environment node
import { Exit } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { emailOf, planned, refusalIn, TOKEN } from "../../testings/sorties";
import { setGuests } from "./details";

const word = fc.stringMatching(/^[a-z]{1,8}$/);
const guest = fc.record({ name: word, email: word.map(emailOf) });
const guests = fc.uniqueArray(guest, {
  maxLength: 20,
  selector: ({ email }) => email,
});
const others = fc.constantFrom("guest", "stranger");

describe("the guests of a sortie", () => {
  it("are the last ones that the owner gave", async () => {
    const { run, kept } = await planned();
    await fc.assert(
      fc.asyncProperty(guests, async (guests) => {
        expect(
          Exit.isSuccess(
            await run(setGuests("owner", { token: TOKEN, guests })),
          ),
        ).toBe(true);
        expect(await kept()).toMatchObject({ guests });
      }),
      { numRuns: 40 },
    );
  });

  it("stay as they are for anyone else, and for what is no address", async () => {
    const { run, kept } = await planned();
    const before = await kept();
    await fc.assert(
      fc.asyncProperty(others, word, guests, async (id, wrong, guests) => {
        const exit = await run(setGuests(id, { token: TOKEN, guests }));
        expect(refusalIn(exit)).not.toBeNull();
        const typo = { name: "", email: wrong };
        expect(
          refusalIn(
            await run(
              setGuests("owner", { token: TOKEN, guests: [...guests, typo] }),
            ),
          ),
        ).toEqual(new Unfit({ field: "guests" }));
        expect(await kept()).toEqual(before);
      }),
      { numRuns: 40 },
    );
  });
});
