import type { KnownPerson } from "@shikanime-studio/sorties-sdk/contract";
import type { Db } from "../database";
import { and, desc, eq, ne, or } from "drizzle-orm";
import { Effect } from "effect";
import * as schema from "../../schema";
import { added, Database } from "../database";
import { parseGuests } from "../sortie/sharing";

/** More sorties than anyone looks back on, and still one quick answer. */
const SORTIES = 200;

type Known = typeof KnownPerson.Type;
type Named = Pick<Known, "email" | "name">;

const person = { name: schema.users.name, email: schema.users.email };

const isRunBy = (userId: string) =>
  or(eq(schema.sorties.ledBy, userId), eq(schema.sorties.requestedBy, userId));

/** Those with an account who are on the sorties that `userId` runs. */
const joinedOn = (
  db: Db,
  table: typeof schema.sortieAttendees | typeof schema.sortieCast,
  userId: string,
) =>
  db
    .select(person)
    .from(table)
    .innerJoin(schema.sorties, eq(schema.sorties.id, table.sortieId))
    .innerJoin(schema.users, eq(schema.users.id, table.userId))
    .where(
      and(
        isRunBy(userId),
        ne(schema.users.id, schema.sorties.ledBy),
        ne(schema.users.id, schema.sorties.requestedBy),
      ),
    )
    .orderBy(desc(added(table)))
    .limit(SORTIES);

const invitedTo = (db: Db, userId: string) =>
  db
    .select({ guests: schema.sorties.guests })
    .from(schema.sorties)
    .where(isRunBy(userId))
    .orderBy(desc(added(schema.sorties)))
    .limit(SORTIES);

/** Everyone once, by their address, with the first name that one has. */
function onceEach(people: readonly Known[]): Known[] {
  const known = new Map<string, Known>();
  for (const { name, email, hasAccount } of people) {
    const key = email.toLowerCase();
    const before = known.get(key);
    if (before?.name) continue;
    known.set(key, {
      // As long as an invitation takes.
      name: name.trim().slice(0, 80),
      email: key,
      hasAccount: before?.hasAccount ?? hasAccount,
    });
  }
  return [...known.values()];
}

const withAccount = (hasAccount: boolean) => (named: Named) => ({
  ...named,
  hasAccount,
});

/**
 * Whom `userId` can invite again: those who joined the sorties they run, and
 * the guests they invited to them. When two run one, which was a photoshoot
 * then, each is left out for the other: they do not see each other's address.
 */
export const knownPeople = Effect.fnUntraced(function* (userId: string) {
  const db = yield* Database;
  const [[me], attendees, cast, invited] = yield* Effect.promise(() =>
    Promise.all([
      db.select(person).from(schema.users).where(eq(schema.users.id, userId)),
      joinedOn(db, schema.sortieAttendees, userId),
      joinedOn(db, schema.sortieCast, userId),
      invitedTo(db, userId),
    ]),
  );
  const guests = invited.flatMap((sortie) => parseGuests(sortie.guests));
  // The name of an account goes before one that was typed.
  return onceEach([
    ...[...attendees, ...cast].map(withAccount(true)),
    ...guests.map(withAccount(false)),
  ]).filter(({ email }) => email !== me?.email.toLowerCase());
});
