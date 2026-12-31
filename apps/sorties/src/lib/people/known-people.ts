import type { KnownPerson } from "@shikanime-studio/sorties-sdk/contract";
import { and, desc, eq, ne, or } from "drizzle-orm";
import { Effect } from "effect";
import * as schema from "../../schema";
import { added, Database } from "../database";
import { parseGuests } from "../sortie/sharing";

/** More sorties than anyone looks back on, and still one quick answer. */
const SORTIES = 200;

/**
 * Whom `userId` can invite again: those who joined the sorties they run, and
 * the guests they invited to them. When two run one, which was a photoshoot
 * then, each is left out for the other: they do not see each other's address.
 */
export const knownPeople = Effect.fnUntraced(function* (userId: string) {
  const db = yield* Database;
  const isRunBy = or(
    eq(schema.sorties.ledBy, userId),
    eq(schema.sorties.requestedBy, userId),
  );
  const person = { name: schema.users.name, email: schema.users.email };
  const isGuest = and(
    isRunBy,
    ne(schema.users.id, schema.sorties.ledBy),
    ne(schema.users.id, schema.sorties.requestedBy),
  );
  const [[me], attendees, cast, invited] = yield* Effect.promise(() =>
    Promise.all([
      db.select(person).from(schema.users).where(eq(schema.users.id, userId)),
      db
        .select(person)
        .from(schema.sortieAttendees)
        .innerJoin(
          schema.sorties,
          eq(schema.sorties.id, schema.sortieAttendees.sortieId),
        )
        .innerJoin(
          schema.users,
          eq(schema.users.id, schema.sortieAttendees.userId),
        )
        .where(isGuest)
        .orderBy(desc(added(schema.sortieAttendees)))
        .limit(SORTIES),
      db
        .select(person)
        .from(schema.sortieCast)
        .innerJoin(
          schema.sorties,
          eq(schema.sorties.id, schema.sortieCast.sortieId),
        )
        .innerJoin(schema.users, eq(schema.users.id, schema.sortieCast.userId))
        .where(isGuest)
        .orderBy(desc(added(schema.sortieCast)))
        .limit(SORTIES),
      db
        .select({ guests: schema.sorties.guests })
        .from(schema.sorties)
        .where(isRunBy)
        .orderBy(desc(added(schema.sorties)))
        .limit(SORTIES),
    ]),
  );

  const known = new Map<string, typeof KnownPerson.Type>();
  const add = (
    people: ReadonlyArray<{ name: string; email: string }>,
    hasAccount: boolean,
  ) => {
    for (const { name, email } of people) {
      const key = email.toLowerCase();
      const before = known.get(key);
      if (key === me?.email.toLowerCase() || before?.name) continue;
      known.set(key, {
        // As long as an invitation takes.
        name: name.trim().slice(0, 80),
        email: key,
        hasAccount: before?.hasAccount ?? hasAccount,
      });
    }
  };
  // The name of an account goes before one that was typed.
  add([...attendees, ...cast], true);
  add(
    invited.flatMap(({ guests }) => parseGuests(guests)),
    false,
  );
  return [...known.values()];
});
