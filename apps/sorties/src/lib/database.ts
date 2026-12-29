import type { BaseSQLiteDatabase, SQLiteTable } from "drizzle-orm/sqlite-core";
import type { SortieStatus } from "./sortie/sortie";
import { eq, sql } from "drizzle-orm";
import { Context } from "effect";
import * as schema from "../schema";

/** D1 in the Worker, and SQLite in memory in the tests. */
export type Db = BaseSQLiteDatabase<"async", unknown, schema.Schema>;

export class Database extends Context.Service<Database, Db>()(
  "@shikanime-studio/sorties/Database",
) {}

export type SortieRow = typeof schema.sorties.$inferSelect;

/** Addresses of guests are for the two who run the sortie, and nobody else. */
export const withoutAddresses = <
  Row extends Pick<SortieRow, "photographerId" | "clientId" | "invitees">,
>(
  sortie: Row,
  userId: string,
): Row =>
  [sortie.photographerId, sortie.clientId].includes(userId)
    ? sortie
    : { ...sortie, invitees: [] };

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
 * Everyone with an account who is on a sortie: the two who own it, the cast,
 * and those who joined by the link. Owners come first.
 */
export async function membersOf(db: Db, sortie: SortieRow): Promise<Member[]> {
  const person = {
    id: schema.users.id,
    name: schema.users.name,
    email: schema.users.email,
  };
  const [photographer, client, cast, attendees] = await Promise.all([
    db
      .select(person)
      .from(schema.users)
      .where(eq(schema.users.id, sortie.photographerId)),
    db
      .select(person)
      .from(schema.users)
      .where(eq(schema.users.id, sortie.clientId)),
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
    ["owner", [...photographer, ...client]],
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

/** Choosing a date schedules what was agreed to, and changes nothing later. */
export function statusOnceDated(status: SortieStatus): SortieStatus {
  return status === "accepted" ? "scheduled" : status;
}
