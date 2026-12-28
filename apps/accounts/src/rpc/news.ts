import { CurrentUser } from "@shikanime-studio/app/auth/session";
import {
  CallingApp,
  FromApp,
  newsGroup,
  NotAnApp,
} from "@shikanime-studio/app/news";
import { answerRpc } from "@shikanime-studio/app/rpc-server";
import { Clock, Effect, Layer } from "effect";
import { identity } from "../lib/auth";
import { createD1Database } from "../lib/db";
import { appOf, newsOf, readNews, switchNews, tellNews } from "../lib/news";

const now = Effect.map(Clock.currentTimeMillis, (at) => new Date(at));

const fromApp = Layer.succeed(FromApp, (call, { headers: { authorization } }) =>
  now.pipe(
    Effect.flatMap((at) =>
      Effect.promise(() => appOf(createD1Database(), authorization, at)),
    ),
    Effect.flatMap((app) =>
      app
        ? Effect.provideService(call, CallingApp, app)
        : Effect.fail(new NotAnApp()),
    ),
  ),
);

const handlers = newsGroup.toLayer({
  getNews: () =>
    Effect.gen(function* () {
      const { id } = yield* CurrentUser;
      const at = yield* now;
      return yield* Effect.promise(() => newsOf(createD1Database(), id, at));
    }),
  readNews: ({ ids }) =>
    Effect.gen(function* () {
      const { id } = yield* CurrentUser;
      const at = yield* now;
      yield* Effect.promise(() => readNews(createD1Database(), id, ids, at));
    }),
  switchNews: ({ app, state }) =>
    Effect.flatMap(CurrentUser, ({ id }) =>
      Effect.promise(() => switchNews(createD1Database(), id, app, state)),
    ),
  tellNews: (told) =>
    Effect.gen(function* () {
      const app = yield* CallingApp;
      const at = yield* now;
      yield* Effect.promise(() => tellNews(createD1Database(), app, told, at));
    }),
});

/** Answers a call about news, from a page or from the server of an app. */
export const handleNews = (request: Request): Promise<Response> =>
  answerRpc(
    newsGroup,
    Layer.mergeAll(handlers, identity.layer, fromApp),
    request,
  );
