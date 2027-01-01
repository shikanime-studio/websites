import type {
  HolderTold,
  News,
  NewsApp,
  NewsSwitch,
  NewsWords,
} from "@shikanime-studio/accounts-sdk/news";
import type { NewsPolicy } from "./policy";
import {
  NewsAppSchema,
  NewsWordsSchema,
} from "@shikanime-studio/accounts-sdk/news";
import { newsScope } from "@shikanime-studio/accounts-sdk/scopes";
import { Database } from "@shikanime-studio/platform";
import { accessScopes } from "@shikanime-studio/sdk/scopes";
import { siteOf } from "@shikanime-studio/sdk/site";
import { and, desc, eq, gte, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { Duration, Option, Schema } from "effect";
import { mutedApps, news, oauthConsents, users } from "../schema";
import { speakingApp } from "./own-name";

/** When it is, and how long news is kept. */
interface Keeping extends Pick<NewsPolicy, "keptFor"> {
  readonly now: Date;
}

const oldestAt = ({ now, keptFor }: Keeping) =>
  new Date(now.getTime() - Duration.toMillis(keptFor));

const isWords = Schema.is(NewsWordsSchema);
const isApp = Schema.is(NewsAppSchema);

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
const opens = (app: NewsApp, scopes: unknown): boolean => {
  const scope = access[app];
  return scope !== undefined && readScopes(scopes).includes(scope);
};

/** The app that an `Authorization` header stands for, if it may tell news. */
export async function appOf(
  db: Database.Db,
  authorization: string | undefined,
  now: Date,
): Promise<NewsApp | null> {
  const app = await speakingApp(db, authorization, newsScope, now);
  return isApp(app) ? app : null;
}

/** One thing that someone was told, which may be again. */
export interface Arrived {
  id: string;
  userId: string;
  words: NewsWords;
}

/** What an app tells, whoever it is for. */
export interface Said {
  words: NewsWords;
  path: string;
  key: string;
  replaces: boolean;
}

export interface Told extends Said {
  to: readonly string[];
}

/** Who let `app` use their account, or let another app use it for them. */
async function allowing(
  db: Database.Db,
  app: NewsApp,
  people: readonly string[],
): Promise<Set<string>> {
  const consents = await db
    .select({
      client: oauthConsents.clientId,
      userId: oauthConsents.userId,
      scopes: oauthConsents.scopes,
    })
    .from(oauthConsents)
    .where(inArray(oauthConsents.userId, [...people]));
  return new Set(
    consents.flatMap(({ client, userId, scopes }) =>
      userId !== null && (client === app || opens(app, scopes)) ? [userId] : [],
    ),
  );
}

/** Who wants to hear nothing from `app`. */
async function muting(
  db: Database.Db,
  app: NewsApp,
  people: readonly string[],
): Promise<Set<string>> {
  const muted = await db
    .select({ userId: mutedApps.userId })
    .from(mutedApps)
    .where(
      and(eq(mutedApps.clientId, app), inArray(mutedApps.userId, [...people])),
    );
  return new Set(muted.map(({ userId }) => userId));
}

async function listening(
  db: Database.Db,
  app: NewsApp,
  people: readonly string[],
): Promise<string[]> {
  const [allowed, muted] = await Promise.all([
    allowing(db, app, people),
    muting(db, app, people),
  ]);
  return [...allowed].filter((userId) => !muted.has(userId));
}

/** Everyone's, or it would stay for who is never told anything again. */
const dropOldNews = (db: Database.Db, keeping: Keeping) =>
  db.delete(news).where(lt(news.toldAt, oldestAt(keeping)));

/** Writes news down, and gives the rows that are new or told again. */
function writeNews(
  db: Database.Db,
  rows: Array<typeof news.$inferInsert>,
  replaces: boolean,
) {
  const told = db.insert(news).values(rows);
  const target = [news.userId, news.clientId, news.topic];
  const kept = replaces
    ? told.onConflictDoUpdate({
        target,
        set: {
          words: sql`excluded.words`,
          path: sql`excluded.path`,
          toldAt: sql`excluded.told_at`,
          readAt: null,
        },
      })
    : told.onConflictDoNothing({ target });
  return kept.returning({ id: news.id, userId: news.userId });
}

/** Keeps what `app` tells for these people. Says who has something new. */
async function keepNews(
  db: Database.Db,
  app: NewsApp,
  people: readonly string[],
  { words, path, key, replaces }: Said,
  keeping: Keeping,
): Promise<Arrived[]> {
  const rows = people.map((userId) => ({
    id: crypto.randomUUID(),
    userId,
    clientId: app,
    topic: key,
    words,
    path,
    toldAt: keeping.now,
  }));
  await dropOldNews(db, keeping);
  const arrived: Arrived[] = [];
  for (const some of Database.rowsFor(news, rows)) {
    const kept = await writeNews(db, some, replaces);
    arrived.push(...kept.map((row) => ({ ...row, words })));
  }
  return arrived;
}

/**
 * Keeps what `app` tells, for those who let it use their account, or let
 * another app use it for them, and did not mute it. Says who has something new.
 */
export async function tellNews(
  db: Database.Db,
  app: NewsApp,
  { to, ...said }: Told,
  keeping: Keeping,
): Promise<Arrived[]> {
  if (to.length === 0) return [];
  const people = await listening(db, app, to);
  return keepNews(db, app, people, said, keeping);
}

/** Whose handle it is, unless they are banned. */
async function holderOf(
  db: Database.Db,
  handle: string,
): Promise<string | undefined> {
  const [holder] = await db
    .select({ id: users.id })
    .from(users)
    .where(
      and(
        eq(users.username, handle),
        or(isNull(users.banned), eq(users.banned, false)),
      ),
    );
  return holder?.id;
}

/**
 * Keeps what someone sends by `app` to who has a handle. They chose it to be
 * reached by it, so they need not have used the app. Muting it still counts.
 */
export async function tellHolder(
  db: Database.Db,
  app: NewsApp,
  { handle, ...said }: Said & { handle: string },
  keeping: Keeping,
): Promise<{ outcome: HolderTold; arrived: Arrived[] }> {
  const holder = await holderOf(db, handle);
  if (holder === undefined) return { outcome: "nobody", arrived: [] };
  const muted = await muting(db, app, [holder]);
  if (muted.has(holder)) return { outcome: "muted", arrived: [] };
  const arrived = await keepNews(db, app, [holder], said, keeping);
  return { outcome: "told", arrived };
}

/** What every app told someone, the newest first. */
export async function newsOf(
  db: Database.Db,
  userId: string,
  { mostShown, ...keeping }: Keeping & Pick<NewsPolicy, "mostShown">,
): Promise<News> {
  const [rows, muted, [owner]] = await Promise.all([
    db
      .select()
      .from(news)
      .where(and(eq(news.userId, userId), gte(news.toldAt, oldestAt(keeping))))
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
    muted: muted.map(({ app }) => app).filter(isApp),
  };
}

/** Someone read these. The ids of someone else's news change nothing. */
export async function readNews(
  db: Database.Db,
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
  db: Database.Db,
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
  db: Database.Db,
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
