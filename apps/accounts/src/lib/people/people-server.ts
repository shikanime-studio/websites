import type { Caller } from "@shikanime-studio/app/access/caller";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import type { Schema } from "../../schema";
import { NotAuthorized } from "@shikanime-studio/app/access/not-authorized";
import {
  PeopleAccess,
  PeopleApi,
  PeopleCaller,
} from "@shikanime-studio/app/access/people";
import { accessScopes } from "@shikanime-studio/app/access/scopes";
import { Context, Effect, Layer } from "effect";
import { HttpRouter, HttpServer, HttpServerRequest } from "effect/http";
import { HttpApiBuilder } from "effect/http-api";
import { answerApi } from "../answer-api";
import { isStillAllowed } from "../consents";
import { findPeople, invitePerson } from "./people";

export interface PeopleServerOptions {
  readonly db: DrizzleD1Database<Schema>;
  /** Which app asks and for whom, if it may look for people. */
  readonly caller: (headers: Headers) => Promise<Caller | null>;
}

class PeopleServer extends Context.Service<PeopleServer, PeopleServerOptions>()(
  "@shikanime-studio/accounts/PeopleServer",
) {}

const Access = Layer.effect(
  PeopleAccess,
  Effect.map(
    PeopleServer,
    ({ db, caller: callerOf }) =>
      (answer) =>
        Effect.gen(function* () {
          const { headers } = yield* HttpServerRequest.HttpServerRequest;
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

const PeopleHandlers = HttpApiBuilder.group(PeopleApi, "people", (handlers) =>
  handlers
    .handle("find", ({ query: { name } }) =>
      Effect.gen(function* () {
        const { db } = yield* PeopleServer;
        const { person } = yield* PeopleCaller;
        return yield* findPeople(db, person, name);
      }),
    )
    .handle("invite", ({ params: { person } }) =>
      Effect.flatMap(PeopleServer, ({ db }) => invitePerson(db, person)),
    ),
);

const Api = HttpApiBuilder.layer(PeopleApi).pipe(
  Layer.provide(PeopleHandlers),
  Layer.provide(Access),
  Layer.provide(HttpServer.layerServices),
);

/** One request of another app of the studio, in someone's name. */
export const peopleHttp = (
  request: Request,
  options: PeopleServerOptions,
): Promise<Response> =>
  answerApi(
    request,
    Effect.flatten(HttpRouter.toHttpEffect(Api)).pipe(
      Effect.provideService(PeopleServer, options),
    ),
  );
