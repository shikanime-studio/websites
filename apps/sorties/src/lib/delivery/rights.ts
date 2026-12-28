import type { Access } from "@shikanime-studio/app/access/scopes";
import type { SortieRow } from "../database";
import { accessProviderOf } from "@shikanime-studio/app/access/scopes";
import { and, eq } from "drizzle-orm";
import { Effect } from "effect";
import { SortieNotFound } from "../../rpc/contract";
import * as schema from "../../schema";
import { Database } from "../database";

/** Who may do what with the files of a sortie. */

/** Everyone on an outing has photos to share. A shoot has a photographer. */
export const maySend = (sortie: SortieRow, userId: string) =>
  sortie.kind === "outing" || sortie.photographerId === userId;

/** The sortie behind a link. */
export const sortieBy = Effect.fnUntraced(function* (token: string) {
  const db = yield* Database;
  const [sortie] = yield* Effect.promise(() =>
    db
      .select()
      .from(schema.sorties)
      .where(eq(schema.sorties.shareToken, token))
      .limit(1),
  );
  return sortie ?? (yield* new SortieNotFound());
});

/** What someone allowed Sorties to do for them in another app, if they did. */
export const permissionOf = Effect.fnUntraced(function* (
  access: Access,
  userId: string,
) {
  const db = yield* Database;
  const [permission] = yield* Effect.promise(() =>
    db
      .select({ id: schema.accounts.id, userId: schema.accounts.userId })
      .from(schema.accounts)
      .where(
        and(
          eq(schema.accounts.providerId, accessProviderOf(access)),
          eq(schema.accounts.userId, userId),
        ),
      )
      .limit(1),
  );
  return permission ?? null;
});
