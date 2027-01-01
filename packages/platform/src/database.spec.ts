import type { Db } from "./database";
import type { Opened } from "./testings/databases";
import { asc, inArray, sql } from "drizzle-orm";
import { Effect } from "effect";
import * as fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Database, MostValues, partsOf, query, rowsFor } from "./database";
import { databases, words } from "./testings/databases";

const row = fc.record({
  text: fc.string({ maxLength: 8 }),
  note: fc.option(fc.string({ maxLength: 8 })),
});
const rows = (maxLength: number) =>
  fc.uniqueArray(row, { maxLength, selector: ({ text }) => text });

const kept = (db: Db) =>
  db
    .select({ text: words.text, note: words.note })
    .from(words)
    .orderBy(asc(words.id));

const few = { numRuns: 25 };

describe.each(Object.entries(databases))("the database %s", (_, open) => {
  let opened: Opened;
  beforeAll(async () => {
    opened = await open();
  });
  afterAll(() => opened.dispose());

  /** The database, empty. */
  const empty = async () => {
    await opened.db.delete(words);
    return opened.db;
  };

  it("gives back what was put in, however much that is", async () => {
    await fc.assert(
      fc.asyncProperty(rows(150), async (written) => {
        const db = await empty();
        for (const some of rowsFor(words, written)) {
          await db.insert(words).values(some);
        }
        expect(await kept(db)).toEqual(written);
      }),
      few,
    );
  });

  it("finds each of a long list", async () => {
    await fc.assert(
      fc.asyncProperty(rows(250), async (written) => {
        const db = await empty();
        for (const some of rowsFor(words, written)) {
          await db.insert(words).values(some);
        }
        const texts = written.map(({ text }) => text);
        const found: string[] = [];
        for (const some of partsOf(texts)) {
          const part = await db
            .select({ text: words.text })
            .from(words)
            .where(inArray(words.text, some));
          found.push(...part.map(({ text }) => text));
        }
        expect(found.sort()).toEqual(texts.sort());
      }),
      few,
    );
  });

  it("answers statements together in their order", async () => {
    await fc.assert(
      fc.asyncProperty(row, async (written) => {
        const db = await empty();
        const [before, , [one], after] = await db.batch([
          kept(db),
          db.insert(words).values(written),
          db.select({ text: words.text }).from(words),
          kept(db),
        ]);
        expect(before).toEqual([]);
        expect(one).toEqual({ text: written.text });
        expect(after).toEqual([written]);
      }),
      few,
    );
  });

  it("changes nothing when one of them fails", async () => {
    await fc.assert(
      fc.asyncProperty(row, row, async (first, next) => {
        fc.pre(first.text !== next.text);
        const db = await empty();
        await db.insert(words).values(first);
        const both = db.batch([
          db.insert(words).values(next),
          db.insert(words).values(first),
        ]);
        await expect(both).rejects.toThrow();
        expect(await kept(db)).toEqual([first]);
      }),
      few,
    );
  });

  it("writes SQL that was written out together, or not at all", async () => {
    await fc.assert(
      fc.asyncProperty(row, row, fc.boolean(), async (first, next, fails) => {
        fc.pre(first.text !== next.text);
        const db = await empty();
        const write = ({ text, note }: typeof first) =>
          sql`insert into word (text, note) values (${text}, ${note})`;
        const all = db.writeAll([
          write(first),
          write(next),
          ...(fails ? [write(first)] : []),
        ]);
        if (fails) await expect(all).rejects.toThrow();
        else await all;
        expect(await kept(db)).toEqual(fails ? [] : [first, next]);
      }),
      few,
    );
  });

  it("takes as many values as it says, and not one more", async () => {
    const db = await empty();
    const asking = (length: number) =>
      db
        .select()
        .from(words)
        .where(inArray(words.text, Array.from({ length }, String)));
    expect(await asking(MostValues)).toEqual([]);
    await expect(asking(MostValues + 1)).rejects.toThrow();
  });

  it("refuses a transaction, which batch is for", async () => {
    await expect(
      opened.db.transaction((within) => within.select().from(words)),
    ).rejects.toThrow();
  });

  it("answers an effect", async () => {
    const one = query((db) => db.get<unknown>(sql`select 1`));
    const asked = Effect.provideService(one, Database, opened.db);
    expect(await Effect.runPromise(asked)).toBeDefined();
  });
});

it("leaves room for the rest of a statement", async () => {
  await fc.assert(
    fc.property(
      fc.array(fc.nat(), { maxLength: 400 }),
      fc.nat({ max: MostValues - 1 }),
      (values, besides) => {
        const parts = partsOf(values, { besides });
        expect(parts.flat()).toEqual(values);
        for (const { length } of parts) {
          expect(length + besides).toBeLessThanOrEqual(MostValues);
        }
      },
    ),
  );
});
