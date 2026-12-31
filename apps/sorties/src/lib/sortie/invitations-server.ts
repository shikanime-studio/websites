import type { Database } from "@shikanime-studio/platform";
import type { Invitation } from "@shikanime-studio/sorties-sdk/invitation";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { InvitationRpcs } from "@shikanime-studio/sorties-sdk/invitation";
import { inArray } from "drizzle-orm";
import { Effect, Layer } from "effect";
import * as schema from "../../schema";
import { endOf } from "./moment";

/** What the links with these ends open. One that opens nothing is left out. */
export async function invitationsOf(
  db: Database.Db,
  tokens: readonly string[],
): Promise<Invitation[]> {
  if (tokens.length === 0) return [];
  const rows = await db
    .select()
    .from(schema.sorties)
    .where(inArray(schema.sorties.shareToken, [...tokens]));
  return rows.map((sortie) => ({
    token: sortie.shareToken,
    title: sortie.title,
    startsLocal: sortie.startsLocal,
    timezone: sortie.timezone,
    overAt: endOf(sortie),
  }));
}

/** One call of another app of the studio, that shows links of sorties. */
export const answerInvitations = (
  request: Request,
  { db, telemetry }: { db: Database.Db; telemetry: Layer.Layer<never> },
): Promise<Response> =>
  answerRpc(
    InvitationRpcs,
    Layer.merge(
      InvitationRpcs.toLayer({
        read: ({ tokens }) => Effect.promise(() => invitationsOf(db, tokens)),
      }),
      telemetry,
    ),
    request,
  );
