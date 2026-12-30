import type { Layer as LayerType } from "effect";
import type { RpcGroup } from "effect/rpc";
import type { SignedIn } from "../auth/session";
import { languageCookieName } from "@shikanime-studio/design/i18n/cookie";
import {
  defaultLanguage,
  languageOf,
} from "@shikanime-studio/design/i18n/languages";
import { parseCookies } from "better-auth/cookies";
import { Effect, Layer, Predicate } from "effect";
import { FetchHttpClient } from "effect/http";
import { askApp } from "../access/ask";
import { accessProviderOf } from "../access/scopes";
import { sendingPath, SendingRpcs } from "../access/sending";
import { CurrentUser } from "../auth/session";
import { answerRpc } from "../rpc-server";
import { SendRpcs } from "./contract";
import { NotConnected, TransfertAway } from "./failures";
import { sendingWordIn } from "./words";

/** The part of a Better Auth server that knows what people allowed. */
interface TokenServer {
  api: {
    getAccessToken: (asked: {
      body: { providerId: string; userId: string };
    }) => Promise<{ accessToken: string }>;
  };
}

export interface SendOptions {
  /** Where Transfert is. */
  readonly site: string;
  /** Who asks: `identity.layer` of the app. */
  readonly identity: LayerType.Layer<SignedIn>;
  /** The app's Better Auth server, which uses `transfert`. */
  readonly auth: () => TokenServer;
  /** How Transfert is reached. */
  readonly send?: typeof fetch;
}

/** Better Auth's own refusal: there is no permission, or it was taken back. */
const isRefusal = (error: unknown) =>
  Predicate.hasProperty(error, "statusCode") && error.statusCode === 400;

const handlersOf = ({
  site,
  auth,
  send = (input, init) => fetch(input, init),
}: SendOptions) => {
  const token = Effect.flatMap(CurrentUser, ({ id: userId }) =>
    Effect.tryPromise({
      try: () =>
        auth().api.getAccessToken({
          body: { providerId: accessProviderOf("transfert"), userId },
        }),
      catch: (cause) =>
        isRefusal(cause) ? new NotConnected() : new TransfertAway({ cause }),
    }),
  );
  type Calls = RpcGroup.Rpcs<typeof SendingRpcs>;
  const ask = <A, E>(use: Parameters<typeof askApp<Calls, A, E>>[2]) =>
    Effect.flatMap(token, ({ accessToken }) =>
      askApp(
        SendingRpcs,
        {
          url: `${site}${sendingPath}`,
          token: accessToken,
          within: "20 seconds",
        },
        use,
      ).pipe(Effect.provideService(FetchHttpClient.Fetch, send)),
    );
  const silence = {
    NotAuthorized: () => new NotConnected(),
    AppAway: (cause: unknown) => new TransfertAway({ cause }),
    RpcClientError: (cause: unknown) => new TransfertAway({ cause }),
  };
  return SendRpcs.toLayer({
    check: () => Effect.asVoid(token),
    open: (transfer) =>
      ask((transfert) => transfert.open(transfer)).pipe(
        Effect.map((opened) => ({ ...opened, site })),
        Effect.catchTags(silence),
      ),
    email: (link) =>
      ask((transfert) => transfert.email(link)).pipe(Effect.catchTags(silence)),
    revoke: (link) =>
      ask((transfert) => transfert.revoke(link)).pipe(
        Effect.catchTags(silence),
      ),
  });
};

/** For the route `/rpc/send`, with `POST`. */
export const answerSend = (
  request: Request,
  options: SendOptions,
): Promise<Response> =>
  answerRpc(
    SendRpcs,
    Layer.merge(handlersOf(options), options.identity),
    request,
  );

/**
 * For the same route with `GET`: the end of the tab in which someone signed in
 * or allowed the app to use Transfert. It closes itself where it may.
 */
export function answerBack(request: Request): Response {
  const language =
    languageOf(
      parseCookies(request.headers.get("cookie") ?? "").get(
        languageCookieName,
      ) ?? "",
    ) ?? defaultLanguage;
  const isRefused = new URL(request.url).searchParams.has("error");
  const words = sendingWordIn(
    language,
    isRefused ? "sending.notAllowed" : "sending.allowed",
  );
  return new Response(
    `<!doctype html><html lang="${language}"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>Shikanime Studio</title><body style="font:16px/1.5 system-ui;margin:20vh auto;max-width:24rem;padding:0 1rem"><p>${words}</p>${isRefused ? "" : "<script>window.close()</script>"}`,
    {
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "private, no-store",
      },
    },
  );
}
