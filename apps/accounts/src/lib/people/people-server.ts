import type { FindCaller } from "@shikanime-studio/sdk/caller";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import type { Schema } from "../../schema";
import type { PeoplePolicy } from "../policy";
import {
  PeopleAccess,
  PeopleCaller,
  PeopleRpcs,
} from "@shikanime-studio/accounts-sdk/people";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { accessScopes } from "@shikanime-studio/sdk/scopes";
import { Context, Effect, Layer } from "effect";
import { isStillAllowed } from "../consents";
import { findPeople, invitePerson } from "./people";

export interface PeopleServerOptions extends PeoplePolicy {
  readonly db: DrizzleD1Database<Schema>;
  /** Which app asks and for whom, if it may look for people. */
  readonly caller: FindCaller;
  /** Where its logs and traces go. */
  readonly telemetry?: Layer.Layer<never>;
}

class PeopleServer extends Context.Service<PeopleServer, PeopleServerOptions>()(
  "@shikanime-studio/accounts/PeopleServer",
) {}

const Access = Layer.effect(
  PeopleAccess,
  Effect.map(
    PeopleServer,
    ({ db, caller: callerOf }) =>
      (answer, { headers }) =>
        Effect.gen(function* () {
          const caller = yield* Effect.orDie(callerOf(new Headers(headers)));
          if (!caller) return yield* new NotAuthorized();
          const isAllowed = yield* Effect.promise(() =>
            isStillAllowed(db, caller, accessScopes.people),
          );
          if (!isAllowed) return yield* new NotAuthorized();
          return yield* Effect.provideService(answer, PeopleCaller, {
            person: caller.subject,
          });
        }),
  ),
);

const Handlers = PeopleRpcs.toLayer({
  find: ({ name }) =>
    Effect.gen(function* () {
      const { db, mostFound } = yield* PeopleServer;
      const { person } = yield* PeopleCaller;
      return yield* findPeople(db, person, name, { mostFound });
    }),
  invite: ({ person }) =>
    Effect.flatMap(PeopleServer, ({ db }) => invitePerson(db, person)),
});

/** One call of another app of the studio, in someone's name. */
export const answerPeople = (
  request: Request,
  options: PeopleServerOptions,
): Promise<Response> =>
  answerRpc(
    PeopleRpcs,
    Layer.mergeAll(Handlers, Access, options.telemetry ?? Layer.empty).pipe(
      Layer.provideMerge(Layer.succeed(PeopleServer, options)),
    ),
    request,
  );
