import type { FoundPerson } from "@shikanime-studio/accounts-sdk/people";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import type { Schema } from "../../schema";
import { NobodyFound } from "@shikanime-studio/accounts-sdk/people";
import { and, asc, eq, isNotNull, isNull, ne, or, sql } from "drizzle-orm";
import { Effect } from "effect";
import { users, userSettings } from "../../schema";

type Db = DrizzleD1Database<Schema>;

/** As many as someone reads. More letters find the others. */
export const MostFound = 8;

const FirstLetters = /(?<=^|\s)\S/gu;

/** Whoever can be found. A banned person or an unchecked address is nobody. */
const canBeFound = and(
  isNotNull(userSettings.findableSince),
  eq(users.emailVerified, true),
  or(isNull(users.banned), eq(users.banned, false)),
);

/**
 * The ways to write what was typed. The database knows small and capital
 * letters of plain Latin only: "élodie" would not find "Élodie".
 */
const spellings = (name: string) => {
  const small = name.toLocaleLowerCase("en");
  const [first = ""] = small;
  return [
    ...new Set([
      name,
      small,
      first.toLocaleUpperCase("en") + small.slice(first.length),
      small.replace(FirstLetters, (letter) => letter.toLocaleUpperCase("en")),
    ]),
  ];
};

/** Those who agreed to it and have `name` in theirs, without `asker`. */
export const findPeople = (
  db: Db,
  asker: string,
  name: string,
): Effect.Effect<FoundPerson[]> =>
  Effect.promise(() =>
    db
      .select({ id: users.id, name: users.name, image: users.image })
      .from(users)
      .innerJoin(userSettings, eq(userSettings.userId, users.id))
      .where(
        and(
          canBeFound,
          ne(users.id, asker),
          or(
            sql`instr(lower(${users.name}), ${name.toLocaleLowerCase("en")})`,
            ...spellings(name).map(
              (spelling) => sql`instr(${users.name}, ${spelling})`,
            ),
          ),
        ),
      )
      .orderBy(asc(users.name), asc(users.id))
      .limit(MostFound),
  );

/** The name and address of someone who can still be found. */
export const invitePerson = Effect.fnUntraced(function* (
  db: Db,
  person: string,
) {
  const [found] = yield* Effect.promise(() =>
    db
      .select({ name: users.name, email: users.email })
      .from(users)
      .innerJoin(userSettings, eq(userSettings.userId, users.id))
      .where(and(canBeFound, eq(users.id, person))),
  );
  return found ?? (yield* new NobodyFound());
});

/** When they agreed to be found, or nothing while they do not. */
export const readFindableSince = (
  db: Db,
  person: string,
): Effect.Effect<Date | null> =>
  Effect.promise(async () => {
    const [found] = await db
      .select({ since: userSettings.findableSince })
      .from(userSettings)
      .where(eq(userSettings.userId, person));
    return found?.since ?? null;
  });

export const setFindable = (
  db: Db,
  person: string,
  since: Date | null,
): Effect.Effect<void> =>
  Effect.promise(() =>
    db
      .insert(userSettings)
      .values({ userId: person, findableSince: since })
      .onConflictDoUpdate({
        target: userSettings.userId,
        set: { findableSince: since },
      }),
  ).pipe(Effect.asVoid);
