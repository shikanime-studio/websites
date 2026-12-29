import type { KnownPerson } from "../../rpc/contract";
import { and, desc, eq, ne, or } from "drizzle-orm";
import { Effect } from "effect";
import * as schema from "../../schema";
import { added, Database } from "../database";
import { parseInvitees } from "../sortie/sharing";

/** More sorties than anyone looks back on, and still one quick answer. */
const SORTIES = 200;

/**
 * Whom `userId` can invite again: those who joined the sorties they run, and
 * the guests they invited to them. Who asked for a shoot, or was asked for
 * one, is left out, as the two do not see each other's address.
 */
export const knownPeople = Effect.fnUntraced(function* (userId: string) {
  const db = yield* Database;
  const isRunBy = or(
    eq(schema.sorties.photographerId, userId),
    eq(schema.sorties.clientId, userId),
  );
  const person = { name: schema.users.name, email: schema.users.email };
  const isGuest = and(
    isRunBy,
    ne(schema.users.id, schema.sorties.photographerId),
    ne(schema.users.id, schema.sorties.clientId),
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
        .select({ invitees: schema.sorties.invitees })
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
    invited.flatMap(({ invitees }) => parseInvitees(invitees)),
    false,
  );
  return [...known.values()];
});
