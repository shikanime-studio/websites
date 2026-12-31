import type { SQLWrapper } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import type { HttpClient } from "effect/http";
import type { FeedPolicy } from "../policy";
import type { Change, Known } from "./change";
import type { FoundType, Page, Source, SourceFailed } from "./source";
import { and, eq, sql } from "drizzle-orm";
import {
  Clock,
  Context,
  Duration,
  Effect,
  Option,
  Schema,
  Stream,
} from "effect";
import { characters, series, sourceEntries, sources } from "../../schema";
import { changeOf } from "./change";
import { pages } from "./source";

type Tables = BaseSQLiteDatabase<"async", unknown>;

/** The database did not take or give what it was asked. */
export class DatabaseFailed extends Schema.TaggedError<DatabaseFailed>()(
  "DatabaseFailed",
  { message: Schema.String },
) {}

/** Where Reiya keeps things. What is written together is kept or lost whole. */
export class Database extends Context.Service<
  Database,
  {
    readonly tables: Tables;
    readonly writeAll: (writes: readonly SQLWrapper[]) => Promise<unknown>;
  }
>()("@shikanime-studio/reiya/Database") {}

type Runs = Pick<FeedPolicy, "runLasts" | "runsKeptFor">;

const inDatabase = <A>(work: () => Promise<A>) =>
  Effect.tryPromise({
    try: work,
    catch: (cause) => new DatabaseFailed({ message: String(cause) }),
  });

/** Lists go in as one JSON, since D1 takes a hundred values at most. */
const each = (values: readonly unknown[]) =>
  sql`json_each(${JSON.stringify(values)})`;

const known = {
  externalId: sourceEntries.externalId,
  content: sourceEntries.content,
};

/** What Reiya has of what a source found, by the names of the source. */
const readKnown = Effect.fnUntraced(function* (
  source: Source,
  found: readonly FoundType[],
) {
  const { tables } = yield* Database;
  const named = and(
    eq(sourceEntries.sourceId, source.id),
    sql`${sourceEntries.externalId} IN (SELECT value FROM ${each(
      found.map(({ externalId }) => externalId),
    )})`,
  );
  const rows = yield* inDatabase(() =>
    Promise.all([
      tables
        .select({ ...known, now: series })
        .from(sourceEntries)
        .leftJoin(series, eq(series.id, sourceEntries.seriesId))
        .where(and(named, sql`${sourceEntries.characterId} IS NULL`)),
      tables
        .select({ ...known, now: characters })
        .from(sourceEntries)
        .innerJoin(characters, eq(characters.id, sourceEntries.characterId))
        .where(named),
    ]),
  );
  return new Map<string, Known>(
    rows.flat().map((row) => [row.externalId, row]),
  );
});

/** Writes what changed of one kind of thing. */
const upsert = (
  table: typeof series | typeof characters,
  changes: readonly Change[],
) =>
  sql`
    INSERT INTO ${table} (
      id, name, japanese_name, description, article_count
    )
    SELECT value ->> 'id', value ->> 'name', value ->> 'japaneseName',
      value ->> 'description', value ->> 'articleCount'
    FROM ${each(changes.map(({ id, values }) => ({ id, ...values })))}
    WHERE true
    ON CONFLICT (id) DO UPDATE SET
      name = excluded.name,
      japanese_name = excluded.japanese_name,
      description = excluded.description,
      article_count = excluded.article_count`;

/** Keeps what the source said, to tell next time what it or someone changed. */
const keepEntries = (
  source: Source,
  changes: readonly Change[],
  seconds: number,
) =>
  sql`
    INSERT INTO source_entry (
      source_id, external_id, source_url, series_id, character_id, content,
      changed_at
    )
    SELECT ${source.id}, value ->> '$.found.externalId',
      value ->> '$.found.url',
      CASE value ->> '$.found._tag' WHEN 'Series' THEN value ->> 'id' END,
      CASE value ->> '$.found._tag' WHEN 'Character' THEN value ->> 'id' END,
      value -> 'found', ${seconds}
    FROM ${each(changes.map(({ id, found }) => ({ id, found })))}
    WHERE true
    ON CONFLICT (source_id, external_id) DO UPDATE SET
      source_url = excluded.source_url,
      content = excluded.content,
      changed_at = excluded.changed_at`;

const linksOf = (changes: readonly Change[], which: "added" | "removed") =>
  changes.flatMap(({ id, links }) =>
    links[which].map((externalId) => ({ id, externalId })),
  );

/**
 * Puts characters in the series that the source says, where Reiya has them.
 * A cross join keeps SQLite to this order: else it reads every entry there is.
 */
const link = (source: Source, changes: readonly Change[]) =>
  sql`
    INSERT OR IGNORE INTO character_series (character_id, series_id)
    SELECT value ->> 'id', source_entry.series_id
    FROM ${each(linksOf(changes, "added"))}
    CROSS JOIN source_entry
      ON source_entry.source_id = ${source.id}
      AND source_entry.external_id = value ->> 'externalId'
    WHERE source_entry.series_id IS NOT NULL`;

const unlink = (source: Source, changes: readonly Change[]) =>
  sql`
    DELETE FROM character_series
    WHERE (character_id, series_id) IN (
      SELECT value ->> 'id', source_entry.series_id
      FROM ${each(linksOf(changes, "removed"))}
      CROSS JOIN source_entry
        ON source_entry.source_id = ${source.id}
        AND source_entry.external_id = value ->> 'externalId'
    )`;

/**
 * Characters can be here before their series is: these wait for it. It reads
 * every character, and in this order: the other way round reads all of them for
 * each series, and a free database is only read so much in a day.
 */
const linkWaiting = (source: Source, added: readonly Change[]) =>
  sql`
    INSERT OR IGNORE INTO character_series (character_id, series_id)
    SELECT waiting.character_id, come.series_id
    FROM source_entry AS waiting INDEXED BY source_entry_character
    CROSS JOIN json_each(waiting.content, '$.series') AS work
    CROSS JOIN source_entry AS come
    WHERE waiting.character_id IS NOT NULL
      AND waiting.source_id = ${source.id}
      AND work.value IN (
        SELECT value FROM ${each(added.map(({ found }) => found.externalId))}
      )
      AND come.source_id = waiting.source_id
      AND come.external_id = work.value
      AND come.series_id IS NOT NULL`;

const count = (changes: readonly Change[], kind: Change["kind"]) =>
  changes.filter((change) => change.kind === kind).length;

/** Everything that a page changes, and that it was read: all of it or none. */
const writesOf = ({
  source,
  page,
  changes,
  run,
  seconds,
}: Written): readonly SQLWrapper[] => {
  const ofKind = (tag: FoundType["_tag"]) =>
    changes.filter(({ found }) => found._tag === tag);
  const cameNew = ofKind("Series").filter(({ kind }) => kind === "added");
  return [
    sql`
      UPDATE source_run SET
        added_count = added_count + ${count(changes, "added")},
        changed_count = changed_count + ${count(changes, "changed")}
      WHERE id = ${run}`,
    upsert(series, ofKind("Series")),
    upsert(characters, ofKind("Character")),
    keepEntries(source, changes, seconds),
    link(source, changes),
    unlink(source, changes),
    // It looks at every character, so only when a series is new.
    ...(cameNew.length > 0 ? [linkWaiting(source, cameNew)] : []),
    sql`UPDATE source SET cursor = ${page.cursor} WHERE id = ${source.id}`,
  ];
};

interface Written {
  readonly source: Source;
  readonly page: Page;
  readonly changes: readonly Change[];
  readonly run: string;
  readonly seconds: number;
}

const now = Effect.map(Clock.currentTimeMillis, (time) =>
  Math.floor(time / 1000),
);

const keepPage = Effect.fn("Feed.keepPage")(function* (
  source: Source,
  run: string,
  page: Page,
) {
  const { writeAll } = yield* Database;
  const had = yield* readKnown(source, page.found);
  const changes = page.found.flatMap((found) =>
    Option.toArray(
      changeOf(found, had.get(found.externalId), crypto.randomUUID()),
    ),
  );
  const seconds = yield* now;
  yield* inDatabase(() =>
    writeAll(writesOf({ source, page, changes, run, seconds })),
  );
});

/** Says that a source is being read, unless it is already. */
const begin = Effect.fnUntraced(function* (
  source: Source,
  { runLasts, runsKeptFor }: Runs,
) {
  const { tables, writeAll } = yield* Database;
  const { read: _, id, ...said } = source;
  const seconds = yield* now;
  const run = crypto.randomUUID();
  yield* inDatabase(() =>
    writeAll([
      tables
        .insert(sources)
        .values({ id, ...said })
        // Not its id: all that it brought would be looked through for it.
        .onConflictDoUpdate({ target: sources.id, set: said }),
      sql`
        DELETE FROM source_run WHERE started_at < ${seconds - Duration.toSeconds(runsKeptFor)}`,
      sql`
        INSERT INTO source_run (id, source_id, started_at, state)
        SELECT ${run}, ${source.id}, ${seconds}, 'running'
        WHERE NOT EXISTS (
          SELECT 1 FROM source_run
          WHERE source_id = ${source.id} AND state = 'running'
            AND started_at > ${seconds - Duration.toSeconds(runLasts)}
        )`,
    ]),
  );
  const [begun] = yield* inDatabase(() =>
    tables
      .select({ cursor: sources.cursor })
      .from(sources)
      .where(
        and(
          eq(sources.id, source.id),
          sql`EXISTS (SELECT 1 FROM source_run WHERE id = ${run})`,
        ),
      ),
  );
  return Option.map(Option.fromUndefinedOr(begun), ({ cursor }) => ({
    run,
    cursor: Option.fromNullOr(cursor),
  }));
});

const end = Effect.fnUntraced(function* (run: string, error: string | null) {
  const { tables } = yield* Database;
  const seconds = yield* now;
  yield* inDatabase(() =>
    tables.run(sql`
      UPDATE source_run SET
        state = ${error === null ? "finished" : "failed"},
        error_message = ${error},
        finished_at = ${seconds}
      WHERE id = ${run}`),
  );
});

/**
 * Brings what changed at a source since it was last read, a few pages of it.
 * Each page is kept with the place it ends at, so whatever fails, the next
 * reading goes on from there. Does nothing while the source is being read.
 */
export const feed = Effect.fn("Feed.feed")(function* (
  source: Source,
  { pagesAnHour, ...runs }: Pick<FeedPolicy, "pagesAnHour"> & Runs,
): Effect.fn.Return<
  void,
  SourceFailed | DatabaseFailed,
  Database | HttpClient.HttpClient
> {
  const begun = yield* begin(source, runs);
  if (Option.isNone(begun)) return;
  const { run, cursor } = begun.value;
  yield* pages(source, cursor).pipe(
    Stream.take(pagesAnHour),
    Stream.runForEach((page) => keepPage(source, run, page)),
    Effect.tapError(({ message }) => end(run, message)),
  );
  yield* end(run, null);
});
