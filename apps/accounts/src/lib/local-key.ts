import type { Database } from "@shikanime-studio/platform";
import type { TokenKeys } from "@shikanime-studio/sdk/signed-token";
import type { Redacted } from "effect";
import { programsClient } from "@shikanime-studio/sdk/assistants";
import { programsOf } from "@shikanime-studio/sdk/caller";
import { Signature } from "@shikanime-studio/std";
import { and, asc, eq, isNull } from "drizzle-orm";
import { Effect } from "effect";
import { oauthConsents } from "../schema";
import { SITE } from "./config";

/** The key that someone's programs and tabs share, which is kept nowhere. */

/**
 * It is made from the permission that they gave their programs, so that taking
 * it back ends the key, and allowing it again makes another one.
 */
export const localKeyOf = Effect.fn("localKeyOf")(function* (
  db: Database.Db,
  person: string,
  secret: Redacted.Redacted,
) {
  const [consent] = yield* Effect.promise(() =>
    db
      .select({ id: oauthConsents.id })
      .from(oauthConsents)
      .where(
        and(
          eq(oauthConsents.userId, person),
          eq(oauthConsents.clientId, programsClient),
          isNull(oauthConsents.referenceId),
        ),
      )
      .orderBy(asc(oauthConsents.createdAt), asc(oauthConsents.id))
      .limit(1),
  );
  return consent
    ? yield* Signature.sign(secret, ["local-key", person, consent.id])
    : null;
});

/** Who let the program in that an `Authorization` header stands for, if any. */
export const personOfProgram = Effect.fnUntraced(function* (
  authorization: string,
  keys: TokenKeys,
) {
  const read = programsOf({ accountsSite: SITE, keys });
  const caller = yield* read(new Headers({ authorization }));
  return caller?.subject ?? null;
});
