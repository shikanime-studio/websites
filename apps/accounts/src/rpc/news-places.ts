import { NewsPlacesRpcs } from "@shikanime-studio/accounts-sdk/news-places";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { CurrentUser } from "@shikanime-studio/sdk/session";
import { Effect, Layer } from "effect";
import { identity } from "../lib/auth";
import { SITE } from "../lib/config";
import { decided } from "../lib/decided";
import { readEmailNews } from "../lib/email/choice";
import { chooseEmailNews } from "../lib/email/news-email";
import { unsubscribing } from "../lib/email/unsubscribing";
import { emailPolicy } from "../lib/policy";
import { forgetDevicesOf, showsNews } from "../lib/push/devices";
import { signIn } from "../lib/sign-in";
import { telemetry } from "../lib/telemetry";
import { mailer, openDatabase } from "../platform";

const handlers = NewsPlacesRpcs.toLayer({
  getDeviceNews: (_, { headers }) =>
    Effect.flatMap(signIn(headers), (owner) =>
      Effect.promise(() => showsNews(openDatabase(), owner)),
    ).pipe(Effect.map((isOn) => (isOn ? ("on" as const) : ("off" as const)))),
  endDeviceNews: (_, { headers }) =>
    Effect.flatMap(signIn(headers), (owner) =>
      Effect.promise(() => forgetDevicesOf(openDatabase(), owner)),
    ),
  getEmailNews: () =>
    Effect.flatMap(CurrentUser, ({ id }) =>
      Effect.promise(() => readEmailNews(openDatabase(), id)),
    ),
  setEmailNews: (choice) =>
    Effect.gen(function* () {
      const { id } = yield* CurrentUser;
      yield* chooseEmailNews(openDatabase(), id, choice, {
        ...(yield* decided(emailPolicy)),
        site: SITE,
        unsubscribing: unsubscribing(),
      });
    }).pipe(Effect.provide(mailer())),
});

/** Answers the settings of any app about where else its news comes. */
export const handleNewsPlaces = (request: Request): Promise<Response> =>
  answerRpc(
    NewsPlacesRpcs,
    Layer.mergeAll(handlers, identity.layer, telemetry),
    request,
  );
