import { CurrentUser } from "@shikanime-studio/foundation/auth/session";
import {
  CallingApp,
  FromApp,
  newsGroup,
  NotAnApp,
} from "@shikanime-studio/foundation/news";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { waitUntil } from "cloudflare:workers";
import { Clock, Effect, Layer } from "effect";
import { identity } from "../lib/auth";
import { SITE } from "../lib/config";
import { createD1Database } from "../lib/db";
import { mailer } from "../lib/email/mailer";
import { emailNews } from "../lib/email/news-email";
import { unsubscribing } from "../lib/email/unsubscribing";
import { appOf, newsOf, readNews, switchNews, tellNews } from "../lib/news";
import { showOnDevices } from "../lib/push/devices";
import { sender } from "../lib/push/sender";
import { telemetry } from "../lib/telemetry";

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
      const db = createD1Database();
      const arrived = yield* Effect.promise(() => tellNews(db, app, told, at));
      // The app that tells has its answer first.
      waitUntil(
        Effect.runPromise(
          showOnDevices(db, arrived, {
            sender: sender(),
            site: SITE,
            now: at.getTime(),
          }).pipe(Effect.provide(telemetry)),
        ),
      );
      const links = { site: SITE, unsubscribing: unsubscribing() };
      waitUntil(
        Effect.runPromise(
          emailNews(db, app, arrived, links).pipe(
            Effect.provide(Layer.merge(mailer(), telemetry)),
          ),
        ),
      );
    }),
});

/** Answers a call about news, from a page or from the server of an app. */
export const handleNews = (request: Request): Promise<Response> =>
  answerRpc(
    newsGroup,
    Layer.mergeAll(handlers, identity.layer, fromApp, telemetry),
    request,
  );
