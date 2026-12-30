import type { SortieRole } from "../../schema";
import type { CastEntry, CharacterEntry } from "../cast";
import type { Db } from "../database";
import { and, asc, eq, isNull } from "drizzle-orm";
import * as schema from "../../schema";
import { normalizeCast, normalizeCharacters } from "../cast";
import { added } from "../database";

/** The characters of a shoot, and who is on it. */

/** The series of this name, which is new when nobody has named it before. */
async function seriesNamed(
  db: Db,
  name: string,
  now: Date,
): Promise<string | null> {
  const find = db
    .select({ id: schema.series.id })
    .from(schema.series)
    .where(eq(schema.series.name, name))
    .limit(1);
  const add = db
    .insert(schema.series)
    .values({ name, createdAt: now })
    .onConflictDoNothing()
    .returning({ id: schema.series.id });
  return findOrAdd(find, add);
}

async function characterNamed(
  db: Db,
  name: string,
  seriesId: string | null,
  now: Date,
): Promise<string | null> {
  const { characters } = schema;
  const isInSeries =
    seriesId === null
      ? isNull(characters.seriesId)
      : eq(characters.seriesId, seriesId);
  const find = db
    .select({ id: characters.id })
    .from(characters)
    .where(and(eq(characters.name, name), isInSeries))
    .limit(1);
  const add = db
    .insert(characters)
    .values({ name, seriesId, createdAt: now })
    .onConflictDoNothing()
    .returning({ id: characters.id });
  return findOrAdd(find, add);
}

type Ids = PromiseLike<ReadonlyArray<{ id: string }>>;

/** Queries run when they are awaited, and may run again. */
async function findOrAdd(find: Ids, add: Ids): Promise<string | null> {
  // Adds nothing when someone else was faster: then it is there to be found.
  const row = (await find)[0] ?? (await add)[0] ?? (await find)[0];
  return row?.id ?? null;
}

/** The characters a shoot is photographing, added when they are new. */
async function resolveCharacters(
  db: Db,
  entries: readonly CharacterEntry[],
): Promise<string[]> {
  const ids: string[] = [];
  const now = new Date();
  for (const { name, series } of normalizeCharacters(entries)) {
    const seriesId = series ? await seriesNamed(db, series, now) : null;
    const id = await characterNamed(db, name, seriesId, now);
    if (id !== null) ids.push(id);
  }
  return ids;
}

/** Who is named for a shoot. */
export async function insertCast(
  db: Db,
  sortieId: string,
  entries: readonly CastEntry[],
  now: Date,
): Promise<void> {
  const rows = normalizeCast(entries);
  if (rows.length === 0) return;
  await db.insert(schema.sortieCast).values(
    rows.map((entry) => ({
      sortieId,
      role: entry.role,
      displayName: entry.name,
      createdAt: now,
    })),
  );
}

/** Characters on a shoot, with their series, in the order they were added. */
export async function listCharacters(
  db: Db,
  sortieId: string,
): Promise<Array<{ id: string; name: string; series: string | null }>> {
  return db
    .select({
      id: schema.characters.id,
      name: schema.characters.name,
      series: schema.series.name,
    })
    .from(schema.sortieCharacters)
    .innerJoin(
      schema.characters,
      eq(schema.characters.id, schema.sortieCharacters.characterId),
    )
    .leftJoin(schema.series, eq(schema.series.id, schema.characters.seriesId))
    .where(eq(schema.sortieCharacters.sortieId, sortieId))
    .orderBy(asc(schema.sortieCharacters.position));
}

/** The cast, grouped later by role on the client. */
export async function listCast(
  db: Db,
  sortieId: string,
): Promise<
  Array<{
    id: string;
    role: SortieRole;
    name: string;
    hasAccount: boolean;
  }>
> {
  const rows = await db
    .select({
      id: schema.sortieCast.id,
      role: schema.sortieCast.role,
      displayName: schema.sortieCast.displayName,
      userName: schema.users.name,
    })
    .from(schema.sortieCast)
    .leftJoin(schema.users, eq(schema.users.id, schema.sortieCast.userId))
    .where(eq(schema.sortieCast.sortieId, sortieId))
    .orderBy(asc(added(schema.sortieCast)));
  return rows.map((row) => ({
    id: row.id,
    role: row.role,
    name: row.userName ?? row.displayName ?? "",
    hasAccount: row.userName !== null,
  }));
}

/** What a shoot is of, in the order it was said. */
export async function insertCharacters(
  db: Db,
  sortieId: string,
  entries: readonly CharacterEntry[],
): Promise<void> {
  const ids = await resolveCharacters(db, entries);
  if (ids.length === 0) return;
  await db
    .insert(schema.sortieCharacters)
    .values(
      ids.map((characterId, position) => ({ sortieId, characterId, position })),
    );
}
