import type { DrizzleD1Database } from "drizzle-orm/d1";
import type { Schema } from "../../schema";
import { RolesAccess, RolesRpcs } from "@shikanime-studio/accounts-sdk/roles";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { ownScopes } from "@shikanime-studio/sdk/scopes";
import { and, eq, isNull, or } from "drizzle-orm";
import { Clock, Effect, Layer } from "effect";
import { users } from "../../schema";
import { speakingApp } from "../own-name";
import { roleOf } from "../roles";

type Db = DrizzleD1Database<Schema>;

const accessWith = (db: Db) =>
  Layer.succeed(RolesAccess, (answer, { headers: { authorization } }) =>
    Effect.gen(function* () {
      const now = new Date(yield* Clock.currentTimeMillis);
      const app = yield* Effect.promise(() =>
        speakingApp(db, authorization, ownScopes.roles, now),
      );
      return yield* app === null ? new NotAuthorized() : answer;
    }),
  );

const roleOfPerson = (db: Db, person: string) =>
  Effect.promise(async () => {
    const [found] = await db
      .select({ role: users.role, banned: users.banned })
      .from(users)
      .where(eq(users.id, person));
    return found?.banned ? "user" : roleOf(found?.role);
  });

/** Who is banned is an admin no more. */
const adminsIn = (db: Db) =>
  Effect.promise(() =>
    db
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          eq(users.role, "admin"),
          or(eq(users.banned, false), isNull(users.banned)),
        ),
      ),
  ).pipe(Effect.map((admins) => admins.map(({ id }) => id)));

/** One call of the server of another app, in its own name. */
export const answerRoles = (request: Request, db: Db): Promise<Response> =>
  answerRpc(
    RolesRpcs,
    Layer.merge(
      RolesRpcs.toLayer({
        roleOf: ({ person }) => roleOfPerson(db, person),
        listAdmins: () => adminsIn(db),
      }),
      accessWith(db),
    ),
    request,
  );
