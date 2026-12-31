import type { Db, SortieRow } from "../database";
import { SortieNotFound } from "@shikanime-studio/sorties-sdk/contract";
import { eq } from "drizzle-orm";
import { Effect } from "effect";
import * as schema from "../../schema";
import { Database } from "../database";

/** Asks the database. When it fails, that is a mistake of ours. */
export const query = <A>(ask: (db: Db) => PromiseLike<A>) =>
  Effect.flatMap(Database, (db) => Effect.promise(async () => ask(db)));

const orNotFound = (rows: readonly SortieRow[]) =>
  rows[0] === undefined
    ? Effect.fail(new SortieNotFound())
    : Effect.succeed(rows[0]);

/** The sortie that a link opens. */
export const sortieBy = (token: string) =>
  query((db) =>
    db
      .select()
      .from(schema.sorties)
      .where(eq(schema.sorties.shareToken, token))
      .limit(1),
  ).pipe(Effect.flatMap(orNotFound));
