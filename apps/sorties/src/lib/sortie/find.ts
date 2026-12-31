import type { SortieRow } from "../database";
import { Database } from "@shikanime-studio/platform";
import { SortieNotFound } from "@shikanime-studio/sorties-sdk/contract";
import { eq } from "drizzle-orm";
import { Effect } from "effect";
import * as schema from "../../schema";

const orNotFound = (rows: readonly SortieRow[]) =>
  rows[0] === undefined
    ? Effect.fail(new SortieNotFound())
    : Effect.succeed(rows[0]);

/** The sortie that a link opens. */
export const sortieBy = (token: string) =>
  Database.query((db) =>
    db
      .select()
      .from(schema.sorties)
      .where(eq(schema.sorties.shareToken, token))
      .limit(1),
  ).pipe(Effect.flatMap(orNotFound));
