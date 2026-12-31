import type { StudioSession } from "../auth/studio-session";
import type { NewsChange } from "./news-changes";
import { useAtomRefresh, useAtomSet, useAtomValue } from "@effect/atom-react";
import {
  newsPath,
  NewsRpcs,
  NewsSchema,
} from "@shikanime-studio/accounts-sdk/news";
import * as Copies from "@shikanime-studio/sdk/copies";
import { studioRpc } from "@shikanime-studio/sdk/rpc-client";
import { NotSignedIn } from "@shikanime-studio/sdk/session";
import { Duration, Effect, Layer } from "effect";
import { getOrElse, isFailure } from "effect/reactivity/AsyncResult";
import {
  family,
  refreshOnWindowFocus,
  withReactivity,
} from "effect/reactivity/Atom";
import { useSession } from "../auth/use-session";
import { studioOutbox, usePerform, useWaiting } from "../outbox-atoms";
import { usualLeaving } from "../usual";
import { NewsChangeSchema, newsWith } from "./news-changes";

/**
 * The cookies of Accounts say who is asking, as every app of the studio is on
 * its domain. A call goes on when the page it was made from is left.
 */
const send: typeof fetch = (input, init) =>
  fetch(input, { ...init, credentials: "include", keepalive: true });

/** What reads the news. */
const newsKey = "news";

/** The news that Accounts keeps, by where Accounts is. */
const newsAt = family((accountsSite: string) => {
  const { Client, kept } = studioRpc(
    "studio/News",
    NewsRpcs,
    () => send,
    Layer.empty,
    `${accountsSite}${newsPath}`,
  );
  const deliver = (change: NewsChange) =>
    Effect.flatMap(Client, (client) =>
      change._tag === "readNews"
        ? client("readNews", { ids: change.ids })
        : client("switchNews", { app: change.app, state: change.state }),
    );
  return {
    /** Read again whenever someone comes back to the window. */
    newsAtom: kept(Copies.device.of(["getNews"], NewsSchema), (client) =>
      client("getNews", undefined),
    ).pipe(withReactivity([newsKey]), refreshOnWindowFocus),
    readAtom: Client.mutation("readNews"),
    /** Of one session, which every app has only one of. */
    outboxOf: family((session: StudioSession) =>
      studioOutbox({
        runtime: Client.runtime,
        schema: NewsChangeSchema,
        deliver,
        refusal: NotSignedIn,
        touches: () => [newsKey],
        session,
      }),
    ),
  };
});

/** The news of who is signed in, for what is no part of a page. */
export const newsAtomAt = (accountsSite: string) =>
  newsAt(accountsSite).newsAtom;

/** Someone's news as they have it, and the ways to read and change it. */
export function useNews(
  accountsSite: string,
  { leaving = usualLeaving }: { readonly leaving?: Duration.Input } = {},
) {
  const { newsAtom, readAtom, outboxOf } = newsAt(accountsSite);
  const outbox = outboxOf(useSession());
  const read = useAtomSet(readAtom, { mode: "promiseExit" });
  const result = useAtomValue(newsAtom);
  const news = getOrElse(result, () => null);
  const waiting = useWaiting(outbox).flatMap(({ change, refusal }) =>
    refusal === null ? [change] : [],
  );
  return {
    news: news && newsWith(news, waiting),
    isFailed: isFailure(result),
    outbox,
    perform: usePerform(outbox),
    /**
     * For a link to another app, whose bell would still ring if it asked
     * Accounts first. What the outbox sends stops when the page is left, and
     * would only go on when this app opens again.
     */
    readBeforeLeaving: (id: string) =>
      Promise.race([
        read({ payload: { ids: [id] } }),
        new Promise((resolve) =>
          setTimeout(resolve, Duration.toMillis(leaving)),
        ),
      ]),
    refresh: useAtomRefresh(newsAtom),
  };
}
