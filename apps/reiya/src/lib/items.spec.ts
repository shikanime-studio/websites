// @vitest-environment node
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { databaseInMemory } from "../testings/database";
import { findCharacters, getBestKnownCharacters } from "./items";

// Few letters, so that names begin alike.
const latin = fc.stringMatching(/^[a-c]{1,5}$/);
const kana = fc.stringMatching(/^[アイウ]{1,5}$/);
const words = (word: fc.Arbitrary<string>) =>
  fc.array(word, { minLength: 1, maxLength: 3 });
const names = fc.record({
  name: words(latin),
  japaneseName: fc.option(words(kana)),
});
const shelf = fc.record({
  series: fc.array(names, { minLength: 1, maxLength: 4 }),
  characters: fc.array(fc.record({ names, series: fc.option(fc.nat(3)) }), {
    minLength: 1,
    maxLength: 8,
  }),
});
type Names = typeof names extends fc.Arbitrary<infer A> ? A : never;
type Shelf = typeof shelf extends fc.Arbitrary<infer A> ? A : never;

const written = ({ name, japaneseName }: Names) =>
  [name.join(" "), japaneseName?.join("・") ?? null] as const;
const holds = ({ name, japaneseName }: Names, searched: readonly string[]) =>
  searched.every((start) =>
    [...name, ...(japaneseName ?? [])].some((word) => word.startsWith(start)),
  );

/** Room for all that a shelf has. */
const roomy = 60;

function reiya({ series, characters }: Shelf, mostCharacters = roomy) {
  const { sqlite, tables } = databaseInMemory();
  for (const [at, one] of series.entries()) {
    sqlite
      .prepare("INSERT INTO series (id, name, japanese_name) VALUES (?, ?, ?)")
      .run(`s${String(at)}`, ...written(one));
  }
  for (const [at, one] of characters.entries()) {
    const id = `c${String(at)}`;
    sqlite
      .prepare(
        "INSERT INTO character (id, name, japanese_name) VALUES (?, ?, ?)",
      )
      .run(id, ...written(one.names));
    if (one.series !== null) {
      sqlite
        .prepare("INSERT INTO character_series VALUES (?, ?)")
        .run(id, `s${String(one.series % series.length)}`);
    }
  }
  return {
    sqlite,
    find: async (searched: string) =>
      (await findCharacters(tables, { words: searched, mostCharacters }))
        .map(({ id }) => id)
        .sort(),
    best: () => getBestKnownCharacters(tables, { mostCharacters }),
  };
}

const expected = ({ series, characters }: Shelf, searched: readonly string[]) =>
  characters.flatMap((one, at) => {
    const work =
      one.series === null ? undefined : series[one.series % series.length];
    return holds(one.names, searched) ||
      (work !== undefined && holds(work, searched))
      ? [`c${String(at)}`]
      : [];
  });

const searches = fc.array(fc.oneof(latin, kana), {
  minLength: 1,
  maxLength: 2,
});

it("finds characters by how words of their name or series begin", async () => {
  await fc.assert(
    fc.asyncProperty(shelf, searches, async (here, searched) => {
      const found = await reiya(here).find(` ${searched.join("  ")} `);
      expect(found).toEqual(expected(here, searched));
    }),
    { numRuns: 100 },
  );
});

it("finds a character by its new name once it is renamed", async () => {
  await fc.assert(
    fc.asyncProperty(shelf, names, searches, async (here, name, searched) => {
      const { sqlite, find } = reiya(here);
      sqlite
        .prepare("UPDATE character SET name = ?, japanese_name = ?")
        .run(...written(name));
      sqlite.exec("DELETE FROM series");
      const alone = here.characters.map(() => ({ names: name, series: null }));
      expect(await find(searched.join(" "))).toEqual(
        expected({ series: [], characters: alone }, searched),
      );
    }),
    { numRuns: 60 },
  );
});

it("answers whatever is written in the search", async () => {
  const [here] = await fc.sample(shelf, { numRuns: 1 });
  const { find } = reiya(here!);
  await fc.assert(
    fc.asyncProperty(fc.string({ unit: "binary" }), async (searched) => {
      expect(await find(searched)).toBeInstanceOf(Array);
    }),
  );
  expect(await find(" ")).toEqual([]);
});

it("shows every character without a search, up to a page of them", async () => {
  const page = fc.integer({ min: 1, max: roomy });
  await fc.assert(
    fc.asyncProperty(shelf, page, async (here, most) => {
      expect(await reiya(here, most).best()).toHaveLength(
        Math.min(most, here.characters.length),
      );
    }),
    { numRuns: 20 },
  );
});
