import type {
  News,
  NewsApp,
  NewsSwitch,
  NewsWords,
  TellingApp,
} from "@shikanime-studio/accounts-sdk/news";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import type { Schema as Tables } from "../schema";
import {
  NewsAppSchema,
  NewsWordsSchema,
  TellingAppSchema,
} from "@shikanime-studio/accounts-sdk/news";
import { newsScope } from "@shikanime-studio/accounts-sdk/scopes";
import { accessScopes } from "@shikanime-studio/sdk/scopes";
import { siteOf } from "@shikanime-studio/sdk/site";
import { and, desc, eq, gte, inArray, isNull, lt, sql } from "drizzle-orm";
import { Option, Schema } from "effect";
import { mutedApps, news, oauthConsents, users } from "../schema";
import { speakingApp } from "./own-name";

/** D1, or the database of the tests. */
export type Db = BaseSQLiteDatabase<"async", unknown, Tables>;

/** What a page shows. Older news is still there, and is left out. */
export const mostShown = 50;

/** News is dropped after three months, read or not. */
export const keptFor = 90 * 24 * 60 * 60 * 1000;
const oldestAt = (now: Date) => new Date(now.getTime() - keptFor);

const isWords = Schema.is(NewsWordsSchema);
const isApp = Schema.is(TellingAppSchema);
const hasSwitch = Schema.is(NewsAppSchema);

/** The provider writes its lists as text, which the database then quotes. */
const decodeScopes = Schema.decodeUnknownOption(
  Schema.Union([
    Schema.Array(Schema.String),
    Schema.fromJsonString(Schema.Array(Schema.String)),
  ]),
);

const readScopes = (kept: unknown): readonly string[] =>
  Option.getOrElse(decodeScopes(kept), () => []);

const access: Readonly<Partial<Record<string, string>>> = accessScopes;

/**
 * Whether these scopes let an app use `app` in someone's name. Who sends files
 * from Sorties uses Transfert, even if they never opened it.
 */
const opens = (app: TellingApp, scopes: unknown): boolean => {
  const scope = access[app];
  return scope !== undefined && readScopes(scopes).includes(scope);
};

/** The app that an `Authorization` header stands for, if it may tell news. */
export async function appOf(
  db: Db,
  authorization: string | undefined,
  now: Date,
): Promise<TellingApp | null> {
  const app = await speakingApp(db, authorization, newsScope, now);
  return isApp(app) ? app : null;
}

/** One thing that someone was told, which may be again. */
export interface Arrived {
  id: string;
  userId: string;
  words: NewsWords;
}

export interface Told {
  to: readonly string[];
  words: NewsWords;
  path: string;
  key: string;
  replaces: boolean;
}

/**
 * Keeps what `app` tells, for those who let it use their account, or let
 * another app use it for them, and did not mute it. Says who has something new.
 */
export async function tellNews(
  db: Db,
  app: TellingApp,
  { to, words, path, key, replaces }: Told,
  now: Date,
): Promise<Arrived[]> {
  if (to.length === 0) return [];
  const [consents, muted] = await Promise.all([
    db
      .select({
        app: oauthConsents.clientId,
        userId: oauthConsents.userId,
        scopes: oauthConsents.scopes,
      })
      .from(oauthConsents)
      .where(inArray(oauthConsents.userId, [...to])),
    db
      .select({ userId: mutedApps.userId })
      .from(mutedApps)
      .where(
        and(eq(mutedApps.clientId, app), inArray(mutedApps.userId, [...to])),
      ),
  ]);
  const quiet = new Set(muted.map(({ userId }) => userId));
  const people = new Set(
    consents.flatMap(({ app: client, userId, scopes }) =>
      userId !== null &&
      !quiet.has(userId) &&
      (client === app || opens(app, scopes))
        ? [userId]
        : [],
    ),
  );
  const rows = Array.from(people, (userId) => ({
    id: crypto.randomUUID(),
    userId,
    clientId: app,
    topic: key,
    words,
    path,
    toldAt: now,
  }));
  // Everyone's, or it would stay for who is never told anything again.
  await db.delete(news).where(lt(news.toldAt, oldestAt(now)));
  const arrived: Arrived[] = [];
  // D1 takes 100 values in a statement, and a row has seven.
  for (let at = 0; at < rows.length; at += 10) {
    const told = db.insert(news).values(rows.slice(at, at + 10));
    const target = [news.userId, news.clientId, news.topic];
    const kept = await (
      replaces
        ? told.onConflictDoUpdate({
            target,
            set: {
              words: sql`excluded.words`,
              path: sql`excluded.path`,
              toldAt: sql`excluded.told_at`,
              readAt: null,
            },
          })
        : told.onConflictDoNothing({ target })
    ).returning({ id: news.id, userId: news.userId });
    arrived.push(...kept.map((row) => ({ ...row, words })));
  }
  return arrived;
}

/** What every app told someone, the newest first. */
export async function newsOf(db: Db, userId: string, now: Date): Promise<News> {
  const [rows, muted, [owner]] = await Promise.all([
    db
      .select()
      .from(news)
      .where(and(eq(news.userId, userId), gte(news.toldAt, oldestAt(now))))
      .orderBy(desc(news.toldAt), desc(news.id))
      .limit(mostShown),
    db
      .select({ app: mutedApps.clientId })
      .from(mutedApps)
      .where(eq(mutedApps.userId, userId)),
    db.select({ email: users.email }).from(users).where(eq(users.id, userId)),
  ]);
  return {
    email: owner?.email ?? "",
    // An app may have told things that this version knows nothing of.
    items: rows.flatMap(({ id, clientId: app, words, path, toldAt, readAt }) =>
      isApp(app) && isWords(words)
        ? [
            {
              id,
              app,
              words,
              path,
              toldAt: toldAt.getTime(),
              state: readAt ? ("read" as const) : ("new" as const),
            },
          ]
        : [],
    ),
    muted: muted.map(({ app }) => app).filter(hasSwitch),
  };
}

/** Someone read these. The ids of someone else's news change nothing. */
export async function readNews(
  db: Db,
  userId: string,
  ids: readonly string[],
  now: Date,
): Promise<void> {
  if (ids.length === 0) return;
  await db
    .update(news)
    .set({ readAt: now })
    .where(
      and(
        eq(news.userId, userId),
        inArray(news.id, [...ids]),
        isNull(news.readAt),
      ),
    );
}

/** Where a notice of the device leads. It is read then. Null for no news of theirs. */
export async function openNews(
  db: Db,
  userId: string,
  id: string,
  now: Date,
): Promise<string | null> {
  const [found] = await db
    .select({ app: news.clientId, path: news.path })
    .from(news)
    .where(and(eq(news.userId, userId), eq(news.id, id)));
  if (!found || !isApp(found.app)) return null;
  await readNews(db, userId, [id], now);
  return `${siteOf(found.app)}${found.path}`;
}

/** Whether someone wants to hear from an app, from now on. */
export async function switchNews(
  db: Db,
  userId: string,
  app: NewsApp,
  state: NewsSwitch,
): Promise<void> {
  await (state === "muted"
    ? db
        .insert(mutedApps)
        .values({ userId, clientId: app })
        .onConflictDoNothing()
    : db
        .delete(mutedApps)
        .where(and(eq(mutedApps.userId, userId), eq(mutedApps.clientId, app))));
}
