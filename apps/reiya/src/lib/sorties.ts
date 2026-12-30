import type { SortieLine } from "@shikanime-studio/sorties-sdk/about";
import {
  NotConnected,
  SortiesAway,
} from "@shikanime-studio/reiya-sdk/contract";
import { accessProviderOf } from "@shikanime-studio/sdk/scopes";
import * as About from "@shikanime-studio/sorties-sdk/about";
import { and, eq } from "drizzle-orm";
import { Context, Effect, Layer } from "effect";
import { accounts } from "../schema";
import { createD1Database } from "./db";

/** What someone allowed Reiya in Sorties: the id of that account of theirs. */
export interface Permission {
  readonly id: string;
  readonly userId: string;
}

/** Someone's own sorties, which Sorties has. */
export class Sorties extends Context.Service<
  Sorties,
  {
    readonly about: (
      permission: Permission | null,
      slug: string,
    ) => Effect.Effect<readonly SortieLine[], NotConnected | SortiesAway>;
  }
>()("@shikanime-studio/reiya/Sorties") {}

/** With the tokens of Accounts that `tokenOf` finds. */
export const layer = (
  /** Fails when Accounts gives none, as after someone took it back. */
  tokenOf: (permission: Permission) => Promise<string>,
) =>
  Layer.effect(
    Sorties,
    Effect.map(About.About, ({ sorties }) => ({
      about: Effect.fn("Sorties.about")(function* (
        permission: Permission | null,
        slug: string,
      ) {
        if (permission === null) return yield* new NotConnected();
        const token = yield* Effect.tryPromise({
          try: () => tokenOf(permission),
          catch: () => new NotConnected(),
        });
        return yield* sorties({ token, key: slug }).pipe(
          Effect.catchTags({
            NotAuthorized: () => Effect.fail(new NotConnected()),
            AppAway: (cause) => Effect.fail(new SortiesAway({ cause })),
          }),
        );
      }),
    })),
  );

/** Whether someone let Reiya see their sorties, and how. */
export async function sortiesPermission(
  userId: string,
): Promise<Permission | null> {
  const [permission] = await createD1Database()
    .select({ id: accounts.id, userId: accounts.userId })
    .from(accounts)
    .where(
      and(
        eq(accounts.providerId, accessProviderOf("sorties")),
        eq(accounts.userId, userId),
      ),
    )
    .limit(1);
  return permission ?? null;
}
