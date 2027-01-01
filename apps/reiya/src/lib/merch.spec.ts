// @vitest-environment node
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { openDatabase } from "../testings/database";
import {
  allMerch,
  conventionsOf,
  getMerch,
  itemOf,
  madeBy,
  soldAt,
} from "./merch";

const NOW = new Date("2027-06-15T12:00:00Z");

const day = fc
  .date({
    min: new Date("2027-06-01T00:00:00Z"),
    max: new Date("2027-06-30T00:00:00Z"),
    noInvalidDate: true,
  })
  .map((date) => date.toISOString().slice(0, 10));

/** Two makers, two conventions and some merch, tied together in any way. */
const world = fc.record({
  items: fc.array(
    fc.record({
      maker: fc.option(fc.nat(1)),
      isAvailable: fc.boolean(),
      works: fc.uniqueArray(fc.nat(1)),
    }),
    { minLength: 1, maxLength: 6 },
  ),
  days: fc.tuple(day, day),
  booths: fc.uniqueArray(fc.tuple(fc.nat(1), fc.nat(1)), {
    selector: String,
  }),
});
type World = typeof world extends fc.Arbitrary<infer A> ? A : never;

function reiya({ items, days, booths }: World) {
  const { sqlite, db } = openDatabase();
  const run = (query: string, ...values: (string | number | null)[]) =>
    sqlite.prepare(query).run(...values);
  for (const at of [0, 1]) {
    run(
      "INSERT INTO maker (id, name, created_at, updated_at) VALUES (?, ?, 0, 0)",
      `m${at}`,
      `Maker ${at}`,
    );
    run("INSERT INTO series (id, name) VALUES (?, ?)", `s${at}`, `Work ${at}`);
    run(
      "INSERT INTO event (id, slug, name, description, starts_on, ends_on, created_at, updated_at) VALUES (?, ?, ?, '', ?, ?, 0, 0)",
      ...[`e${at}`, `fair-${at}`, `Fair ${at}`, days[at]!, days[at]!],
    );
  }
  for (const [event, maker] of booths)
    run(
      "INSERT INTO event_maker (event_id, maker_id) VALUES (?, ?)",
      `e${event}`,
      `m${maker}`,
    );
  for (const [at, item] of items.entries()) {
    run(
      "INSERT INTO item (id, name, maker_id, availability, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 0)",
      `i${at}`,
      `Item ${at}`,
      item.maker === null ? null : `m${item.maker}`,
      item.isAvailable ? "available" : "unavailable",
      at,
    );
    for (const work of item.works)
      run(
        "INSERT INTO item_series (item_id, series_id) VALUES (?, ?)",
        `i${at}`,
        `s${work}`,
      );
  }
  return db;
}

/** The fairs of a maker that are not over. */
const fairsOf = ({ booths, days }: World, maker: number | null) =>
  booths
    .filter(([event, one]) => one === maker && days[event]! >= "2027-06-15")
    .map(([event]) => `fair-${event}`)
    .sort();

it("ties each piece to its maker, its works and the conventions to come", async () => {
  await fc.assert(
    fc.asyncProperty(world, async (here) => {
      const merch = await getMerch(reiya(here), allMerch, NOW);
      expect(merch).toHaveLength(here.items.length);
      for (const { card } of merch) {
        const item = here.items[Number(card.id.slice(1))]!;
        expect(card.artist.href).toBe(
          item.maker === null ? undefined : `/artists/m${item.maker}`,
        );
        expect(card.status).toBe(item.isAvailable ? "OPEN" : "CLOSED");
        expect(card.series?.map(({ id }) => id)).toEqual(
          item.works.map((work) => `s${work}`).sort(),
        );
        expect(card.conventions?.map(({ slug }) => slug).sort()).toEqual(
          fairsOf(here, item.maker),
        );
      }
    }),
    { numRuns: 60 },
  );
});

it("reads only what is asked for, as it is among all merch", async () => {
  await fc.assert(
    fc.asyncProperty(world, fc.nat(1), async (here, which) => {
      const db = reiya(here);
      const all = await getMerch(db, allMerch, NOW);
      const makers = here.booths
        .filter(([event]) => event === which)
        .map(([, maker]) => `m${maker}`);
      expect(await getMerch(db, itemOf("i0"), NOW)).toEqual(
        all.filter(({ card }) => card.id === "i0"),
      );
      expect(await getMerch(db, madeBy(`m${which}`), NOW)).toEqual(
        all.filter(({ makerId }) => makerId === `m${which}`),
      );
      expect(await getMerch(db, soldAt(db, `e${which}`), NOW)).toEqual(
        all.filter(({ makerId }) => makers.includes(makerId ?? "")),
      );
    }),
    { numRuns: 60 },
  );
});

it("lists the conventions of an artist, the soonest first", async () => {
  await fc.assert(
    fc.asyncProperty(world, fc.nat(1), async (here, maker) => {
      const found = await conventionsOf(reiya(here), `m${maker}`, NOW);
      expect(found.map(({ slug }) => slug).sort()).toEqual(
        fairsOf(here, maker),
      );
      const starts = found.map(({ days }) => days?.from ?? "");
      expect(starts).toEqual([...starts].sort());
    }),
    { numRuns: 60 },
  );
});
