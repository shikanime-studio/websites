import type { Caller } from "@shikanime-studio/app/access/caller";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import type { Schema } from "../../schema";
import { NotAuthorized } from "@shikanime-studio/app/access/not-authorized";
import {
  PeopleAccess,
  PeopleCaller,
  PeopleRpcs,
} from "@shikanime-studio/app/access/people";
import { accessScopes } from "@shikanime-studio/app/access/scopes";
import { answerRpc } from "@shikanime-studio/app/rpc-server";
import { Context, Effect, Layer } from "effect";
import { isStillAllowed } from "../consents";
import { findPeople, invitePerson } from "./people";

export interface PeopleServerOptions {
  readonly db: DrizzleD1Database<Schema>;
  /** Which app asks and for whom, if it may look for people. */
  readonly caller: (headers: Headers) => Promise<Caller | null>;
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
          const caller = yield* Effect.promise(async () => {
            const caller = await callerOf(new Headers(headers));
            return caller &&
              (await isStillAllowed(db, caller, accessScopes.people))
              ? caller
              : null;
          });
          if (!caller) return yield* new NotAuthorized();
          return yield* Effect.provideService(answer, PeopleCaller, {
            person: caller.subject,
          });
        }),
  ),
);

const Handlers = PeopleRpcs.toLayer({
  find: ({ name }) =>
    Effect.gen(function* () {
      const { db } = yield* PeopleServer;
      const { person } = yield* PeopleCaller;
      return yield* findPeople(db, person, name);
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
