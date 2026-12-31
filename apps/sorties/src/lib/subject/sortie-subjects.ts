import type { Subject } from "@shikanime-studio/sdk/subjects";
import { Database } from "@shikanime-studio/platform";
import { asc, eq } from "drizzle-orm";
import { Effect } from "effect";
import * as schema from "../../schema";
import { added } from "../database";

/** What the sorties are about, as the database keeps it. */

/** In the order it was said. */
export const subjectsOf = (sortieId: string) => {
  const { sortieSubjects: subjects } = schema;
  return Database.query((db) =>
    db
      .select({ app: subjects.app, key: subjects.key })
      .from(subjects)
      .where(eq(subjects.sortieId, sortieId))
      .orderBy(asc(added(subjects))),
  );
};

/** Keeps them, once: the same sortie may be sent again. */
export const addSubjects = (sortieId: string, about: readonly Subject[]) =>
  about.length === 0
    ? Effect.void
    : Database.query(async (db) => {
        await db
          .insert(schema.sortieSubjects)
          .values(about.map(({ app, key }) => ({ sortieId, app, key })))
          .onConflictDoNothing();
      });
