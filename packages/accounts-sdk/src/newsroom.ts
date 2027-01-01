import type { AccountsClient } from "@shikanime-studio/sdk/accounts-client";
import type { AskedApp } from "@shikanime-studio/sdk/ask";
import type { HolderTold, NewsWords, ToldNews } from "./news";
import type { Patience } from "./usual";
import { AppAway, askApp } from "@shikanime-studio/sdk/ask";
import { ownToken } from "@shikanime-studio/sdk/own-token";
import { Array, Context, Effect, Layer } from "effect";
import { longest, mostPeople, newsPath, NewsRpcs } from "./news";
import { newsScope } from "./scopes";
import { usualPatience, usualTelling } from "./usual";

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
    /**
     * Tells who has a handle what someone sends them, and says what became of
     * it: who sends it waits for that.
     */
    readonly tellHolder: (
      handle: string,
      news: ToldNews,
    ) => Effect.Effect<HolderTold, AppAway>;
  }
>()("@shikanime-studio/accounts-sdk/Newsroom") {}

/** Tells Accounts, as the app that it knows as `accounts`. */
export const layer = (
  accounts: AccountsClient,
  patience: Patience = usualTelling,
  /** For news that someone waits to hear of. */
  waited: Patience = usualPatience,
) => {
  const token = ownToken({ accounts, scope: newsScope });
  const url = `${accounts.accountsSite}${newsPath}`;

  /** Asks Accounts, which gets as long for each time as `patience` says. */
  const asking = <A, E>(
    { call: within, whole }: Patience,
    times: number,
    ask: (app: AskedApp) => Effect.Effect<A, E>,
  ) =>
    token.get.pipe(
      Effect.flatMap((token) => ask({ url, token, within })),
      // The token may be one that Accounts no longer takes.
      Effect.tapError(() => token.forget),
      Effect.timeout(whole),
      Effect.retry({ times }),
    );

  return Layer.succeed(Newsroom, {
    tell: Effect.fn("Newsroom.tell")((to: readonly string[], news: ToldNews) =>
      Effect.forEach(
        Array.chunksOf(Array.dedupe(to), mostPeople),
        (some) =>
          asking(patience, 2, (app) =>
            askApp(NewsRpcs, app, (accounts) =>
              accounts.tellNews({ to: some, ...news }),
            ),
          ),
        { discard: true },
      ).pipe(
        Effect.catchCause((cause) =>
          Effect.logWarning("Nobody was told", news.key, cause),
        ),
      ),
    ),
    tellHolder: Effect.fn("Newsroom.tellHolder")(
      (handle: string, news: ToldNews) =>
        asking(waited, 1, (app) =>
          askApp(NewsRpcs, app, (accounts) =>
            accounts.tellHolder({ handle, ...news }),
          ),
        ).pipe(Effect.mapError((cause) => new AppAway({ cause }))),
    ),
  });
};
