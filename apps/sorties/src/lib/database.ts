import type { BaseSQLiteDatabase, SQLiteTable } from "drizzle-orm/sqlite-core";
import { eq, sql } from "drizzle-orm";
import { Context } from "effect";
import * as schema from "../schema";

/** D1 in the Worker, and SQLite in memory in the tests. */
export type Db = BaseSQLiteDatabase<"async", unknown, schema.Schema>;

export class Database extends Context.Service<Database, Db>()(
  "@shikanime-studio/sorties/Database",
) {}

export type SortieRow = typeof schema.sorties.$inferSelect;

/** Addresses of guests are for who runs the sortie, and nobody else. */
export const withoutAddresses = <
  Row extends Pick<SortieRow, "ledBy" | "requestedBy" | "guests">,
>(
  sortie: Row,
  userId: string,
): Row =>
  [sortie.ledBy, sortie.requestedBy].includes(userId)
    ? sortie
    : { ...sortie, guests: [] };

/** The order in which rows were added, which their ids do not tell. */
export const added = (table: SQLiteTable) => sql`${table}.rowid`;

/** What someone is to a sortie. Anyone else with the link is a visitor. */
export type Standing = "owner" | "member";

export interface Member {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly standing: Standing;
}

/**
 * Everyone with an account who is on a sortie: who runs it first, then those who
 * joined. One that was a photoshoot is run by two, its photographer and who had
 * asked, and those with a role on it are still there.
 */
export async function membersOf(db: Db, sortie: SortieRow): Promise<Member[]> {
  const person = {
    id: schema.users.id,
    name: schema.users.name,
    email: schema.users.email,
  };
  const [lead, asker, cast, attendees] = await Promise.all([
    db
      .select(person)
      .from(schema.users)
      .where(eq(schema.users.id, sortie.ledBy)),
    db
      .select(person)
      .from(schema.users)
      .where(eq(schema.users.id, sortie.requestedBy)),
    db
      .select(person)
      .from(schema.sortieCast)
      .innerJoin(schema.users, eq(schema.users.id, schema.sortieCast.userId))
      .where(eq(schema.sortieCast.sortieId, sortie.id)),
    db
      .select(person)
      .from(schema.sortieAttendees)
      .innerJoin(
        schema.users,
        eq(schema.users.id, schema.sortieAttendees.userId),
      )
      .where(eq(schema.sortieAttendees.sortieId, sortie.id)),
  ]);
  const members = new Map<string, Member>();
  for (const [standing, people] of [
    ["owner", [...lead, ...asker]],
    ["member", [...cast, ...attendees]],
  ] as const) {
    for (const each of people) {
      if (!members.has(each.id)) members.set(each.id, { ...each, standing });
    }
  }
  return [...members.values()];
}

/** What `userId` is to the sortie, or null for someone who is not on it. */
export async function standingOf(
  db: Db,
  sortie: SortieRow,
  userId: string,
): Promise<Standing | null> {
  const members = await membersOf(db, sortie);
  return members.find((member) => member.id === userId)?.standing ?? null;
}
