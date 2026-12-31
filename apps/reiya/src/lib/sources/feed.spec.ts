// @vitest-environment node
import type { FoundType, Source } from "./source";
import { Settings } from "@shikanime-studio/std";
import { Effect, Exit, Layer, Option, Schema } from "effect";
import { HttpClient, HttpClientResponse } from "effect/http";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { databaseInMemory } from "../../testings/database";
import { feedPolicy } from "../policy";
import { feed } from "./feed";
import { ExternalId, SourceFailed } from "./source";

const externalId = Schema.decodeUnknownSync(ExternalId);
const text = fc.string({ minLength: 1 }).filter((one) => one.trim() === one);
const shared = {
  url: fc.webUrl({ validSchemes: ["https"] }),
  name: text,
  japaneseName: fc.option(text),
  description: fc.option(text),
  articleCount: fc.nat(300),
};
// Few of them, so that a source speaks of the same ones again.
const seriesId = fc.nat(4).map((id) => externalId(`S${String(id)}`));
const characterId = fc.nat(4).map((id) => externalId(`C${String(id)}`));
const found: fc.Arbitrary<FoundType> = fc.oneof(
  fc.record({
    _tag: fc.constant("Series" as const),
    externalId: seriesId,
    ...shared,
  }),
  fc.record({
    _tag: fc.constant("Character" as const),
    externalId: characterId,
    series: fc.uniqueArray(seriesId, { maxLength: 3 }),
    ...shared,
  }),
);
const page = fc.uniqueArray(found, {
  maxLength: 6,
  selector: (one) => one.externalId,
});
const pages = fc.array(page, { minLength: 1, maxLength: 5 });

/** A source that says these things in turn. Its cursor counts them. */
const saying = (
  said: readonly (readonly FoundType[])[],
  isAway: (at: number) => boolean = () => false,
): Source => ({
  id: "test",
  name: "Test",
  websiteUrl: "https://example.com/",
  licenseName: "None",
  licenseUrl: "https://example.com/license",
  read: (cursor) => {
    const at = Number(Option.getOrElse(cursor, () => "0"));
    return isAway(at)
      ? Effect.fail(new SourceFailed({ source: "test", message: "Away" }))
      : Effect.succeed({
          found: said[at] ?? [],
          cursor: String(Math.min(at + 1, said.length)),
          rest: at + 1 < said.length ? "more" : "none",
        });
  },
});

/** No source of these tests is anywhere but here. */
const noNetwork = Layer.succeed(
  HttpClient.HttpClient,
  HttpClient.make((request) =>
    Effect.succeed(
      HttpClientResponse.fromWeb(request, new Response(null, { status: 404 })),
    ),
  ),
);

// Made once: the migrations take longer than all that a test does with it.
const { sqlite, layer, all } = databaseInMemory();

const usual = Effect.runSync(Settings.decided({})(feedPolicy));

/** Reiya with nothing in it. */
function reiya() {
  sqlite.exec(`
    DELETE FROM character_series; DELETE FROM source_entry;
    DELETE FROM source_run; DELETE FROM source;
    DELETE FROM character; DELETE FROM series`);
  const runs = Layer.merge(layer, noNetwork);
  return {
    read: (source: Source, pagesAnHour = 100) =>
      Effect.runPromiseExit(
        Effect.provide(feed(source, { ...usual, pagesAnHour }), runs),
      ),
    things: () =>
      all(`SELECT external_id, name, japanese_name, description, article_count
        FROM source_entry INNER JOIN (
          SELECT id, name, japanese_name, description, article_count FROM series
          UNION ALL
          SELECT id, name, japanese_name, description, article_count
          FROM character
        ) ON id = COALESCE(series_id, character_id) ORDER BY external_id`),
    links: () =>
      all(`SELECT one.external_id AS character, other.external_id AS series
        FROM character_series
        INNER JOIN source_entry AS one USING (character_id)
        INNER JOIN source_entry AS other
          ON other.series_id = character_series.series_id
        ORDER BY 1, 2`),
  };
}

const lastSaid = (said: readonly (readonly FoundType[])[]) =>
  [...new Map(said.flat().map((one) => [one.externalId, one])).values()].sort(
    (a, b) => (a.externalId < b.externalId ? -1 : 1),
  );

const rowOf = (one: FoundType) => ({
  external_id: one.externalId,
  name: one.name,
  japanese_name: one.japaneseName,
  description: one.description,
  article_count: one.articleCount,
});

const linksOf = (said: readonly FoundType[]) => {
  const there = new Set(said.map((one) => one.externalId));
  return said.flatMap((one) =>
    one._tag === "Character"
      ? one.series
          .filter((id) => there.has(id))
          .sort()
          .map((id) => ({ character: one.externalId, series: id }))
      : [],
  );
};

it("says what the source said last, however its pages are cut and read", async () => {
  await fc.assert(
    fc.asyncProperty(
      pages,
      fc.integer({ min: 1, max: 3 }),
      async (said, pageCount) => {
        const { read, things, links } = reiya();
        for (let at = 0; at < said.length; at += pageCount) {
          expect(Exit.isSuccess(await read(saying(said), pageCount))).toBe(
            true,
          );
        }
        const last = lastSaid(said);
        expect(things()).toEqual(last.map(rowOf));
        expect(links()).toEqual(linksOf(last));
        expect(all("SELECT SUM(added_count) AS n FROM source_run")).toEqual([
          { n: last.length },
        ]);
      },
    ),
    { numRuns: 60 },
  );
});

it("changes nothing when the source says the same again", async () => {
  await fc.assert(
    fc.asyncProperty(page, async (said) => {
      const { read, things, links } = reiya();
      await read(saying([said]));
      const before = [things(), links()];
      await read(saying([said, said, said]));
      expect([things(), links()]).toEqual(before);
      expect(all("SELECT SUM(changed_count) AS n FROM source_run")).toEqual([
        { n: 0 },
      ]);
    }),
    { numRuns: 40 },
  );
});

it("goes on from the last page that was kept once the source is back", async () => {
  await fc.assert(
    fc.asyncProperty(pages, fc.nat(4), async (said, away) => {
      const { read, things, links } = reiya();
      const isAway = (at: number) => at === away % said.length;
      expect(Exit.isFailure(await read(saying(said, isAway)))).toBe(true);
      expect(all("SELECT state, error_message FROM source_run")).toEqual([
        { state: "failed", error_message: "Away" },
      ]);
      await read(saying(said));
      const last = lastSaid(said);
      expect(things()).toEqual(last.map(rowOf));
      expect(links()).toEqual(linksOf(last));
    }),
    { numRuns: 40 },
  );
});

it("keeps what someone corrected, and lets the source change the rest", async () => {
  await fc.assert(
    fc.asyncProperty(
      found,
      found,
      text,
      fc.constantFrom("name", "japanese_name", "description"),
      async (first, then, written, column) => {
        const again = { ...then, externalId: first.externalId };
        fc.pre(first._tag === again._tag && rowOf(first)[column] !== written);
        const { read, things } = reiya();
        await read(saying([[first]]));
        const table = first._tag === "Series" ? "series" : "character";
        sqlite.prepare(`UPDATE ${table} SET ${column} = ?`).run(written);
        await read(saying([[first], [again]]));
        await read(saying([[first], [again]]));
        expect(things()).toEqual([{ ...rowOf(again), [column]: written }]);
      },
    ),
    { numRuns: 60 },
  );
});

it("does not bring back what someone took out", async () => {
  await fc.assert(
    fc.asyncProperty(page, page, async (said, later) => {
      const { read, things, links } = reiya();
      await read(saying([said]));
      sqlite.exec("DELETE FROM series; DELETE FROM character");
      await read(saying([said, [...said, ...later]]));
      const gone = new Set(said.map(({ externalId: id }) => id));
      const left = lastSaid([later]).filter((one) => !gone.has(one.externalId));
      expect(things()).toEqual(left.map(rowOf));
      expect(links()).toEqual(linksOf(left));
    }),
    { numRuns: 40 },
  );
});

it("leaves a source alone while it is being read", async () => {
  const { read } = reiya();
  const [said] = await fc.sample(page, { numRuns: 1 });
  await read(saying([]));
  sqlite.exec(`UPDATE source_run SET state = 'running'`);
  await read(saying([said ?? []]));
  expect(all("SELECT count(*) AS n FROM source_entry")).toEqual([{ n: 0 }]);
  // One that died half an hour ago holds nobody up.
  sqlite.exec("UPDATE source_run SET started_at = started_at - 1801");
  await read(saying([said ?? []]));
  expect(all("SELECT count(*) AS n FROM source_entry")).toEqual([
    { n: said?.length },
  ]);
});
