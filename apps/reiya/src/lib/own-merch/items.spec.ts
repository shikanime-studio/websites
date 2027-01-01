// @vitest-environment node
import { Duration } from "effect";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { now, room, withPeople, writtenItem } from "../../testings/artists";
import { allMerch, getMerch } from "../merch";
import { artistOf, saveArtist } from "./artist";
import { listOwnItems, removeItem, saveItem } from "./items";
import { addPicture, erasePicturesLeft, readPicture } from "./pictures";
import { listReported, reportItem, settleReports } from "./reports";

const artist = { name: "Aki", about: "", links: [], conventions: [] };
const picture = { jpeg: "/9j/AAAA", width: 3, height: 4 };
const options = { ...room, now };

/** Two artists, a and b, with nothing yet. */
async function studio() {
  const here = withPeople(["a", "b", "c"]);
  await here.run(saveArtist("a", artist, { now }));
  await here.run(saveArtist("b", artist, { now }));
  const own = async (person: string) =>
    here.run(listOwnItems((await here.run(artistOf(person)))!.id));
  return { ...here, own };
}

it("reads back what was written of a piece, and shows it to everyone", async () => {
  await fc.assert(
    fc.asyncProperty(writtenItem, writtenItem, async (first, second) => {
      const { db, own, run } = await studio();
      await run(saveItem("a", { id: null, ...first }, options));
      const [added] = await own("a");
      expect(added).toMatchObject({ ...first, state: "shown" });
      await run(saveItem("a", { id: added!.id, ...second }, options));
      expect(await own("a")).toEqual([
        { ...second, id: added!.id, state: "shown" },
      ]);
      const [card] = await getMerch(db, allMerch, now);
      expect(card?.card.title).toBe(second.name);
    }),
    { numRuns: 40 },
  );
});

it("lets nobody touch what is not theirs", async () => {
  const { own, refusal, run } = await studio();
  const [piece] = await fc.sample(writtenItem, { numRuns: 1 });
  await run(saveItem("a", { id: null, ...piece! }, options));
  const [mine] = await own("a");
  const { id } = mine!;
  expect(await refusal(saveItem("b", { ...piece!, id }, options))).toBe(
    "NoItem",
  );
  expect(await refusal(removeItem("b", id))).toBe("NoItem");
  expect(await refusal(saveItem("c", { id: null, ...piece! }, options))).toBe(
    "NoArtist",
  );
  const { id: theirs } = await run(addPicture("b", picture, options));
  expect(
    await refusal(
      saveItem("a", { ...piece!, id, pictures: [theirs] }, options),
    ),
  ).toBe("NoPicture");
  expect(await own("a")).toEqual([mine]);
  await run(removeItem("a", id));
  expect(await own("a")).toEqual([]);
});

it("takes no more pieces than one artist can have", async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.integer({ min: 1, max: 4 }),
      writtenItem,
      async (mostItems, piece) => {
        const { own, refusal, run } = await studio();
        const few = { ...options, mostItems };
        for (let at = 0; at < mostItems; at += 1)
          await run(saveItem("a", { id: null, ...piece }, few));
        expect(await refusal(saveItem("a", { id: null, ...piece }, few))).toBe(
          "TooManyItems",
        );
        expect(await own("a")).toHaveLength(mostItems);
      },
    ),
    { numRuns: 10 },
  );
});

it("keeps the pictures that a piece has, in order, and erases the others", async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.array(fc.nat(3), { maxLength: 4 }).map((all) => [...new Set(all)]),
      fc.array(fc.nat(3), { maxLength: 4 }).map((all) => [...new Set(all)]),
      async (first, second) => {
        const { all, own, run } = await studio();
        const [piece] = await fc.sample(writtenItem, { numRuns: 1 });
        const added: string[] = [];
        for (let at = 0; at < 4; at += 1)
          added.push((await run(addPicture("a", picture, options))).id);
        const ids = (chosen: readonly number[]) =>
          chosen.map((at) => added[at]!);
        await run(
          saveItem("a", { ...piece!, id: null, pictures: ids(first) }, options),
        );
        const { id } = (await own("a"))[0]!;
        await run(
          saveItem("a", { ...piece!, id, pictures: ids(second) }, options),
        );
        const tomorrow = new Date(now.getTime() + 2 * 86_400_000);
        await run(
          erasePicturesLeft({ now: tomorrow, pictureWaits: Duration.days(1) }),
        );
        const [after] = await own("a");
        expect(after?.pictures.map((one) => one.id)).toEqual(ids(second));
        expect(all("SELECT id FROM item_picture")).toHaveLength(second.length);
      },
    ),
    { numRuns: 30 },
  );
});

it("has no room past its limits, for one person or for all", async () => {
  const { refusal, run } = await studio();
  const size = picture.jpeg.length;
  const tight = { ...options, mostOwnBytes: size, mostPictureBytes: 2 * size };
  await run(addPicture("a", picture, tight));
  expect(await refusal(addPicture("a", picture, tight))).toBe("NoRoom");
  await run(addPicture("b", picture, tight));
  expect(await refusal(addPicture("c", picture, tight))).toBe("NoRoom");
});

it("hides what was taken down, with its pictures, until it is shown again", async () => {
  const { db, own, refusal, run } = await studio();
  const [piece] = await fc.sample(writtenItem, { numRuns: 1 });
  const { id: shot } = await run(addPicture("a", picture, options));
  await run(saveItem("a", { ...piece!, id: null, pictures: [shot] }, options));
  const { id } = (await own("a"))[0]!;
  const seen = async () => (await getMerch(db, allMerch, now)).length;

  await run(reportItem("b", { id, reason: "first" }, { now }));
  await run(reportItem("b", { id, reason: "again" }, { now }));
  await run(reportItem("c", { id, reason: "too" }, { now }));
  const [reported] = await run(listReported());
  expect([...reported!.reasons].sort()).toEqual(["again", "too"]);
  expect(await seen()).toBe(1);

  await run(settleReports({ id, state: "takenDown" }, { now }));
  expect(await seen()).toBe(0);
  expect(await run(readPicture(shot))).toBeNull();
  // Writing it anew doesn't bring it back, and it can't be reported.
  await run(saveItem("a", { ...piece!, id, pictures: [shot] }, options));
  expect(await seen()).toBe(0);
  expect((await own("a"))[0]?.state).toBe("takenDown");
  expect(await refusal(reportItem("b", { id, reason: "x" }, { now }))).toBe(
    "NoItem",
  );

  await run(settleReports({ id, state: "shown" }, { now }));
  expect(await seen()).toBe(1);
  expect(await run(readPicture(shot))).toBe(picture.jpeg);
  expect(await run(listReported())).toEqual([]);
});
