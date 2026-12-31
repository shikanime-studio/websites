import { Unfit } from "@shikanime-studio/sorties-sdk/contract";
// @vitest-environment node
import { Exit } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { emailOf, planned, refusalIn, TOKEN } from "../../testings/sorties";
import { setGuests, setNotes } from "./details";

const word = fc.stringMatching(/^[a-z]{1,8}$/);
const guest = fc.record({ name: word, email: word.map(emailOf) });
const guests = fc.uniqueArray(guest, {
  maxLength: 20,
  selector: ({ email }) => email,
});
const others = fc.constantFrom("guest", "stranger");

describe("the notes and the guests of a sortie", () => {
  it("are the last ones that the owner gave", async () => {
    const { run, kept } = await planned();
    await fc.assert(
      fc.asyncProperty(fc.string(), guests, async (notes, guests) => {
        expect(
          Exit.isSuccess(await run(setNotes("owner", { token: TOKEN, notes }))),
        ).toBe(true);
        expect(
          Exit.isSuccess(
            await run(setGuests("owner", { token: TOKEN, guests })),
          ),
        ).toBe(true);
        expect(await kept()).toMatchObject({
          description: notes.trim() || null,
          guests,
        });
      }),
      { numRuns: 40 },
    );
  });

  it("stay as they are for anyone else, and for what is no address", async () => {
    const { run, kept } = await planned();
    const before = await kept();
    await fc.assert(
      fc.asyncProperty(others, word, guests, async (id, notes, guests) => {
        const exits = [
          await run(setNotes(id, { token: TOKEN, notes })),
          await run(setGuests(id, { token: TOKEN, guests })),
        ];
        expect(exits.every((exit) => refusalIn(exit) !== null)).toBe(true);
        const typo = { name: "", email: notes };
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
