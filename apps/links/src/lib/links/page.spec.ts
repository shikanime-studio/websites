// @vitest-environment node
import type { Around } from "../../testings/around";
import { Duration } from "effect";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { linkOf, linksWith, SortiesSite } from "../../testings/around";
import { addLink } from "./links";
import { readOwnPage, readPage, setAbout } from "./page";

const reading = { now: new Date(0), sortieKnownFor: Duration.minutes(5) };
const doing = { ...reading, site: SortiesSite, mostLinks: 50 };
const people = ["ann", "ben"] as const;
const written = { url: "https://example.com/", name: "Mine" };

it("shows a page at the handle of who made it, and at no other", async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.subarray([...people]),
      fc.string({ maxLength: 20 }),
      async (makers, about) => {
        const { run } = await linksWith(people, {
          handles: { "ann-a": "ann", "ben-b": "ben" },
          sorties: [],
        });
        for (const maker of makers) {
          await run(addLink(maker, written, doing));
          await run(setAbout(maker, about));
        }
        for (const [handle, person] of [
          ["ann-a", "ann"],
          ["ben-b", "ben"],
          ["nobody", "none"],
        ] as const) {
          const page = await run(readPage(handle, reading));
          if (person !== "none" && makers.includes(person)) {
            expect(page).toMatchObject({ handle, name: person, about });
          } else expect(page).toBeNull();
        }
      },
    ),
    { numRuns: 15 },
  );
});

it("goes with a handle to whoever takes it", async () => {
  const around: Around = { handles: { star: "ann" }, sorties: [] };
  const { run } = await linksWith(people, around);
  for (const person of people) {
    await run(addLink(person, { ...written, name: person }, doing));
    await run(readOwnPage(person, reading));
  }
  const nameAt = async (handle: string) =>
    (await run(readPage(handle, reading)))?.name ?? null;
  expect(await nameAt("star")).toBe("ann");

  around.handles = { star: "ben", moon: "ann" };
  expect(await nameAt("star")).toBe("ben");
  expect(await run(readOwnPage("ben", reading))).toMatchObject({
    handle: "star",
  });
  expect(await nameAt("moon")).toBe("ann");

  // Without Accounts, it is as it last was here.
  around.handles = null;
  expect(await nameAt("star")).toBe("ben");
  expect(await run(readOwnPage("ben", reading))).toMatchObject({
    handle: "star",
  });
});

it("keeps a sortie that is over for who made the page", async () => {
  const token = "0123456789abcdef01234567";
  const { run } = await linksWith(["ann"], {
    handles: { ann: "ann" },
    sorties: [
      {
        ...{ token, title: "Picnic", startsLocal: "1970-01-01" },
        ...{ timezone: "UTC", overAt: 1000 },
      },
    ],
  });
  await run(addLink("ann", { url: linkOf(token), name: "" }, doing));
  expect((await run(readPage("ann", reading)))?.links).toHaveLength(1);

  const later = { ...reading, now: new Date(1000) };
  // It was the only one, so there is no page left.
  expect(await run(readPage("ann", later))).toBeNull();
  expect((await run(readOwnPage("ann", later))).links).toHaveLength(1);
});
