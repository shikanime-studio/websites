import type { DrizzleD1Database } from "drizzle-orm/d1";
import type { Schema } from "../../schema";
import {
  HandlesAccess,
  HandlesRpcs,
} from "@shikanime-studio/app/access/handles";
import { handlesScope } from "@shikanime-studio/app/access/handles-scope";
import { NotAuthorized } from "@shikanime-studio/app/access/not-authorized";
import { answerRpc } from "@shikanime-studio/app/rpc-server";
import { Clock, Effect, Layer } from "effect";
import { speakingApp } from "../own-name";
import { handleOf, holderOf } from "./handles";

const accessWith = (db: DrizzleD1Database<Schema>) =>
  Layer.succeed(HandlesAccess, (answer, { headers: { authorization } }) =>
    Effect.gen(function* () {
      const now = new Date(yield* Clock.currentTimeMillis);
      const app = yield* Effect.promise(() =>
        speakingApp(db, authorization, handlesScope, now),
      );
      return yield* app === null ? new NotAuthorized() : answer;
    }),
  );

/** One call of the server of another app, in its own name. */
export const answerHandles = (
  request: Request,
  db: DrizzleD1Database<Schema>,
): Promise<Response> =>
  answerRpc(
    HandlesRpcs,
    Layer.merge(
      HandlesRpcs.toLayer({
        holderOf: ({ handle }) => holderOf(db, handle),
        handleOf: ({ person }) => handleOf(db, person),
      }),
      accessWith(db),
    ),
    request,
  );
