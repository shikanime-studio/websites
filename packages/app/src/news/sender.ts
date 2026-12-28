import type { Language } from "@shikanime-studio/design/i18n/languages";
import type { AccountsClient } from "../auth/server";
import type { NewsWords, ToldNews } from "./news";
import { Array, Clock, Effect, Layer, Schema } from "effect";
import { studioRpc } from "../rpc-client";
import { longest, mostPeople, newsGroup, newsPath } from "./news";
import { newsScope } from "./scope";

const Token = Schema.Struct({
  access_token: Schema.NonEmptyString,
  expires_in: Schema.Number,
});

/** A token is not used for its last minute, as a call takes a moment. */
const margin = 60_000;

const clip = (words: string, most: number) =>
  words.length > most ? `${words.slice(0, most - 1)}…` : words;

/** The words of something to tell, written once for each language. */
export function newsWords(
  write: (language: Language) => NewsWords[Language],
): NewsWords {
  // Names that people give can be of any length.
  const said = (language: Language) => {
    const { title, body } = write(language);
    return {
      title: clip(title, longest.title),
      body: clip(body, longest.body),
    };
  };
  return { en: said("en"), fr: said("fr"), ja: said("ja") };
}

/** Tells people something, by their ids in Accounts. */
export type TellNews = (
  to: readonly string[],
  news: ToldNews,
) => Effect.Effect<void>;

/**
 * How an app's server tells people something, through Accounts. It speaks in
 * the app's own name, as the news is for others than who caused it.
 *
 * What was done stays done when they can't be told, so it never fails.
 */
export function newsSender(
  { accountsSite, clientId, clientSecret }: AccountsClient,
  send: typeof fetch = (input, init) => fetch(input, init),
): TellNews {
  // Only the value is kept from one request to the next: a Worker can't wait
  // for what another request asked.
  let kept: { token: string; until: number } | null = null;

  const askToken = Effect.gen(function* () {
    const answer = yield* Effect.tryPromise((signal) =>
      send(`${accountsSite}/api/auth/oauth2/token`, {
        method: "POST",
        body: new URLSearchParams({
          grant_type: "client_credentials",
          client_id: clientId,
          client_secret: clientSecret,
          scope: newsScope,
        }),
        signal,
      }).then((response): Promise<unknown> => response.json()),
    );
    const { access_token: token, expires_in: seconds } =
      yield* Schema.decodeUnknownEffect(Token)(answer);
    const now = yield* Clock.currentTimeMillis;
    kept = { token, until: now + seconds * 1000 - margin };
    return token;
  });

  const token = Effect.flatMap(Clock.currentTimeMillis, (now) =>
    kept && kept.until > now ? Effect.succeed(kept.token) : askToken,
  );

  const { run } = studioRpc(
    `${clientId}/News`,
    newsGroup,
    () => send,
    Layer.empty,
    `${accountsSite}${newsPath}`,
  );

  return (to, news) =>
    Effect.forEach(
      Array.chunksOf(Array.dedupe(to), mostPeople),
      (some) =>
        token.pipe(
          Effect.flatMap((bearer) =>
            Effect.tryPromise(() =>
              run((client) =>
                client(
                  "tellNews",
                  { to: some, ...news },
                  { headers: { authorization: `Bearer ${bearer}` } },
                ),
              ),
            ),
          ),
          // The token may be one that Accounts no longer takes.
          Effect.tapError(() =>
            Effect.sync(() => {
              kept = null;
            }),
          ),
          Effect.timeout("10 seconds"),
          Effect.retry({ times: 2 }),
        ),
      { discard: true },
    ).pipe(
      Effect.catchCause((cause) =>
        Effect.logWarning("Nobody was told", news.key, cause),
      ),
    );
}
