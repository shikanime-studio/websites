import {
  CallingApp,
  FromApp,
  NewsRpcs,
  NotAnApp,
} from "@shikanime-studio/accounts-sdk/news";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { CurrentUser } from "@shikanime-studio/sdk/session";
import { waitUntil } from "cloudflare:workers";
import { Clock, Effect, Layer } from "effect";
import { identity } from "../lib/auth";
import { SITE } from "../lib/config";
import { createD1Database } from "../lib/db";
import { decided } from "../lib/decided";
import { mailer } from "../lib/email/mailer";
import { emailNews } from "../lib/email/news-email";
import { unsubscribing } from "../lib/email/unsubscribing";
import { appOf, newsOf, readNews, switchNews, tellNews } from "../lib/news";
import { emailPolicy, newsPolicy, pushPolicy } from "../lib/policy";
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

const handlers = NewsRpcs.toLayer({
  getNews: () =>
    Effect.gen(function* () {
      const { id } = yield* CurrentUser;
      const following = { ...(yield* decided(newsPolicy)), now: yield* now };
      return yield* Effect.promise(() =>
        newsOf(createD1Database(), id, following),
      );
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
      const { keptFor } = yield* decided(newsPolicy);
      const showing = yield* decided(pushPolicy);
      const mailing = yield* decided(emailPolicy);
      const arrived = yield* Effect.promise(() =>
        tellNews(db, app, told, { now: at, keptFor }),
      );
      // The app that tells has its answer first.
      waitUntil(
        Effect.runPromise(
          showOnDevices(db, arrived, {
            ...showing,
            sender: sender(),
            site: SITE,
            now: at.getTime(),
          }).pipe(Effect.provide(telemetry)),
        ),
      );
      const options = {
        ...mailing,
        site: SITE,
        unsubscribing: unsubscribing(),
      };
      waitUntil(
        Effect.runPromise(
          emailNews(db, app, arrived, options).pipe(
            Effect.provide(Layer.merge(mailer(), telemetry)),
          ),
        ),
      );
    }),
});

/** Answers a call about news, from a page or from the server of an app. */
export const handleNews = (request: Request): Promise<Response> =>
  answerRpc(
    NewsRpcs,
    Layer.mergeAll(handlers, identity.layer, fromApp, telemetry),
    request,
  );
