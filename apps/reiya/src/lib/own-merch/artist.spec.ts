// @vitest-environment node
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { now, withPeople, writtenArtist } from "../../testings/artists";
import { conventionsAhead, readArtist, saveArtist } from "./artist";

const fairs = { over: "2027-06-01", soon: "2027-06-20", later: "2027-07-01" };
const ahead = ["soon", "later"];

it("reads back what was last written, and keeps one artist for each", async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.array(fc.tuple(fc.constantFrom("a", "b"), writtenArtist(ahead)), {
        minLength: 1,
        maxLength: 5,
      }),
      async (writes) => {
        const { all, run } = withPeople(["a", "b"], fairs);
        for (const [person, written] of writes)
          await run(saveArtist(person, written, { now }));
        const coming = await run(conventionsAhead(now));
        for (const [person, written] of new Map(writes))
          expect(await run(readArtist(person, coming))).toMatchObject({
            ...written,
            conventions: ahead.filter((fair) =>
              written.conventions.includes(fair),
            ),
          });
        expect(all("SELECT id FROM maker")).toHaveLength(new Map(writes).size);
      },
    ),
    { numRuns: 40 },
  );
});

it("only has what is not over to choose from, and keeps a booth of the past", async () => {
  const { all, run } = withPeople(["a"], fairs);
  const [written] = await fc.sample(writtenArtist([]), { numRuns: 1 });
  await run(saveArtist("a", written!, { now: new Date("2027-05-01") }));
  const before = { ...written!, conventions: ["over"] };
  await run(saveArtist("a", before, { now: new Date("2027-05-01") }));
  await run(saveArtist("a", written!, { now }));
  expect(all("SELECT event_id FROM event_maker")).toEqual([
    { event_id: "over" },
  ]);
  const coming = await run(conventionsAhead(now));
  expect(coming.map(({ slug }) => slug)).toEqual(ahead);
});
