import type { Language } from "@shikanime-studio/design/i18n/languages";
import type { AccountsClient } from "@shikanime-studio/sdk/accounts-client";
import type { NewsWords, ToldNews } from "./news";
import { ownToken } from "@shikanime-studio/sdk/own-token";
import { studioRpc } from "@shikanime-studio/sdk/rpc-client";
import { Array, Effect, Layer } from "effect";
import { longest, mostPeople, newsGroup, newsPath } from "./news";
import { newsScope } from "./scope";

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
  accounts: AccountsClient,
  send: typeof fetch = (input, init) => fetch(input, init),
): TellNews {
  const { accountsSite, clientId } = accounts;
  const token = ownToken({ accounts, scope: newsScope, send });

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
        token.get.pipe(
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
          Effect.tapError(() => token.forget),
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
