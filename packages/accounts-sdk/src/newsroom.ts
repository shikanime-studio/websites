import type { AccountsClient } from "@shikanime-studio/sdk/accounts-client";
import type { NewsWords, ToldNews } from "./news";
import type { Patience } from "./usual";
import { askApp } from "@shikanime-studio/sdk/ask";
import { ownToken } from "@shikanime-studio/sdk/own-token";
import { Array, Context, Effect, Layer } from "effect";
import { longest, mostPeople, newsPath, NewsRpcs } from "./news";
import { newsScope } from "./scopes";
import { usualTelling } from "./usual";

type Language = keyof NewsWords;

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

/**
 * How an app's server tells people something, through Accounts. It speaks in
 * the app's own name, as the news is for others than who caused it.
 */
export class Newsroom extends Context.Service<
  Newsroom,
  {
    /**
     * Tells people something, by their ids in Accounts. What was done stays
     * done when they can't be told, so it never fails.
     */
    readonly tell: (
      to: readonly string[],
      news: ToldNews,
    ) => Effect.Effect<void>;
  }
>()("@shikanime-studio/accounts-sdk/Newsroom") {}

/** Tells Accounts, as the app that it knows as `accounts`. */
export const layer = (
  accounts: AccountsClient,
  { call: within, whole }: Patience = usualTelling,
) => {
  const token = ownToken({ accounts, scope: newsScope });
  const url = `${accounts.accountsSite}${newsPath}`;

  return Layer.succeed(Newsroom, {
    tell: Effect.fn("Newsroom.tell")((to: readonly string[], news: ToldNews) =>
      Effect.forEach(
        Array.chunksOf(Array.dedupe(to), mostPeople),
        (some) =>
          token.get.pipe(
            Effect.flatMap((token) =>
              askApp(NewsRpcs, { url, token, within }, (app) =>
                app.tellNews({ to: some, ...news }),
              ),
            ),
            // The token may be one that Accounts no longer takes.
            Effect.tapError(() => token.forget),
            Effect.timeout(whole),
            Effect.retry({ times: 2 }),
          ),
        { discard: true },
      ).pipe(
        Effect.catchCause((cause) =>
          Effect.logWarning("Nobody was told", news.key, cause),
        ),
      ),
    ),
  });
};
