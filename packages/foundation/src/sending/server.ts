import type { SignedIn } from "@shikanime-studio/sdk/session";
import type { SQLiteColumn } from "drizzle-orm/sqlite-core";
import type { Layer as LayerType } from "effect";
import type { RpcGroup } from "effect/rpc";
import type { LinkedAccounts, ReadingDb } from "../news/teller";
import { languageCookieName } from "@shikanime-studio/design/i18n/cookie";
import {
  defaultLanguage,
  languageOf,
} from "@shikanime-studio/design/i18n/languages";
import { askApp } from "@shikanime-studio/sdk/ask";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { accessProviderOf } from "@shikanime-studio/sdk/scopes";
import { sendingPath, SendingRpcs } from "@shikanime-studio/sdk/sending";
import { CurrentUser } from "@shikanime-studio/sdk/session";
import { parseCookies } from "better-auth/cookies";
import { and, eq } from "drizzle-orm";
import { Effect, Layer, Predicate, Schema } from "effect";
import { FetchHttpClient } from "effect/http";
import { SendRpcs } from "./contract";
import { NotConnected, TransfertAway } from "./failures";
import { sendingWordIn } from "./words";

/** The part of a Better Auth server that knows what people allowed. */
interface TokenServer {
  api: {
    getAccessToken: (asked: {
      body: { accountId: string; userId: string };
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
  /** The app's database, where Better Auth keeps what people allowed. */
  readonly db: () => ReadingDb;
  readonly accounts: LinkedAccounts & { readonly id: SQLiteColumn };
  /** How Transfert is reached. */
  readonly send?: typeof fetch;
}

const readRows = Schema.decodeUnknownSync(
  Schema.Array(Schema.Struct({ id: Schema.NonEmptyString })),
);

/** Better Auth's own refusal: there is no permission, or it was taken back. */
const isRefusal = (error: unknown) =>
  Predicate.hasProperty(error, "statusCode") && error.statusCode === 400;

const away = (cause: unknown) =>
  Effect.andThen(
    Effect.logError("Transfert does not answer", cause),
    new TransfertAway(),
  );

const handlersOf = ({
  site,
  auth,
  db,
  accounts,
  send = (input, init) => fetch(input, init),
}: SendOptions) => {
  /** Null for someone who never allowed it. */
  const findToken = async (userId: string) => {
    const [permission] = readRows(
      await db()
        .select({ id: accounts.id })
        .from(accounts)
        .where(
          and(
            eq(accounts.providerId, accessProviderOf("transfert")),
            eq(accounts.userId, userId),
          ),
        )
        .limit(1),
    );
    if (!permission) return null;
    // It renews a token that is old.
    const { accessToken } = await auth().api.getAccessToken({
      body: { accountId: permission.id, userId },
    });
    return accessToken;
  };
  const token = Effect.flatMap(CurrentUser, ({ id }) =>
    Effect.tryPromise({
      try: () => findToken(id),
      catch: (cause) => cause,
    }).pipe(
      Effect.catch((cause): Effect.Effect<null, TransfertAway> =>
        isRefusal(cause) ? Effect.succeed(null) : away(cause),
      ),
      Effect.flatMap((found) =>
        found === null
          ? Effect.fail(new NotConnected())
          : Effect.succeed(found),
      ),
    ),
  );
  type Calls = RpcGroup.Rpcs<typeof SendingRpcs>;
  const ask = <A, E>(use: Parameters<typeof askApp<Calls, A, E>>[2]) =>
    Effect.flatMap(token, (bearer) =>
      askApp(
        SendingRpcs,
        {
          url: `${site}${sendingPath}`,
          token: bearer,
          within: "20 seconds",
        },
        use,
      ).pipe(Effect.provideService(FetchHttpClient.Fetch, send)),
    );
  const silence = {
    NotAuthorized: () => new NotConnected(),
    AppAway: away,
    RpcClientError: away,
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
