import type {
  KeptContent,
  Market,
  NewVersion,
  Review,
  SentModule,
  SharedWords,
} from "@shikanime-studio/fade-sdk/shared-module";
import type { Database } from "../../platform";
import {
  KeptContentSchema,
  NoLongerWaiting,
  SharedModuleNotFound,
  SharedModuleStopped,
  SharesTooMany,
  UnfitSettings,
  WordsSchema,
} from "@shikanime-studio/fade-sdk/shared-module";
import { and, asc, count, desc, eq, isNull, ne, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { Array, Clock, Effect, Option, Schema } from "effect";
import {
  sharedModuleReports as reports,
  sharedModules as shared,
  sharedModuleVersions as versions,
} from "../../schema";
import { faultsOfSettings } from "./settings-faults";

/**
 * What people share, in Fade's database. Each change says in its own statement
 * who may make it, and of what: an admin accepts the version that they saw, and
 * not the one that came in between.
 */

/** The most that one person shares. */
export const MostShared = 50;
/** How often one module can be sent. */
export const MostVersions = 200;

type Version = typeof versions.$inferSelect;

const wordsFrom = Schema.decodeUnknownOption(WordsSchema);
const contentFrom = Schema.decodeUnknownOption(KeptContentSchema);

const wordsOf = ({
  name,
  authorName: author,
  about,
  tags,
}: Pick<
  Version,
  "about" | "authorName" | "name" | "tags"
>): Option.Option<SharedWords> => wordsFrom({ name, author, about, tags });

const contentOf = ({
  source,
  settings,
}: Pick<Version, "settings" | "source">): Option.Option<KeptContent> =>
  contentFrom(
    source === null
      ? { _tag: "preset", modules: settings }
      : {
          ...{ _tag: "effect", source },
          ...(settings !== null && { shown: settings }),
        },
  );

/** What someone reads of a version. One that can't be read is left out. */
const readVersion = (version: Version) =>
  Option.all({ words: wordsOf(version), content: contentOf(version) }).pipe(
    Option.map((read) => ({ number: version.number, ...read })),
  );

const timeNow = Effect.map(Clock.currentTimeMillis, (now) => new Date(now));

const newer = alias(versions, "newer");

/** The number of the version that everyone can add. */
const shownNumber = (db: Database) =>
  db
    .select({ number: sql<number>`max(${newer.number})` })
    .from(newer)
    .where(and(eq(newer.moduleId, shared.id), eq(newer.state, "accepted")));

const isOpen = and(isNull(shared.leftAt), isNull(shared.stoppedAt));

/** Nothing of a version that nobody looks at any more is kept. */
const emptied = { source: null, settings: null } as const;

/** What someone sends, and when. */
interface Sending extends NewVersion {
  readonly user: string;
  /** In seconds, as the table has it. */
  readonly seconds: number;
}

/** Their own module of this kind, unless an admin stopped it. */
const mineOf = ({ module, user, content }: Sending) =>
  and(
    eq(shared.id, module),
    eq(shared.userId, user),
    eq(shared.kind, content._tag),
    isNull(shared.stoppedAt),
  );

/** Whether it is theirs, and was not sent too often. */
function mayGoOn(db: Database, sending: Sending) {
  const sent = db
    .select({ count: count() })
    .from(newer)
    .where(eq(newer.moduleId, sending.module));
  return sql`exists (select 1 from ${shared} where ${mineOf(sending)})
    and (${sent}) < ${MostVersions}`;
}

/** The module itself, the first time. The columns come as the table has them. */
const insertModule = (
  db: Database,
  { module, user, content, seconds }: Sending,
) =>
  db
    .insert(shared)
    .select(
      sql`select ${module}, ${user}, ${content._tag}, 0, ${seconds}, null, null,
          null, null
        where (select count(*) from ${shared} where user_id = ${user})
          < ${MostShared}`,
    )
    .onConflictDoNothing();

/** Versions that nobody will look at any more, now that there is a new one. */
const emptyOlder = (db: Database, sending: Sending) =>
  db
    .update(versions)
    .set({
      ...emptied,
      state: sql`case ${versions.state}
        when 'waiting' then 'replaced' else ${versions.state} end`,
    })
    .where(
      and(
        eq(versions.moduleId, sending.module),
        ne(versions.state, "accepted"),
        mayGoOn(db, sending),
      ),
    );

/** What is in a version, each as a column. */
function contentColumns({ words, content }: NewVersion) {
  const source = content._tag === "effect" ? content.source : null;
  const settings =
    content._tag === "preset" ? content.modules : (content.shown ?? null);
  return {
    name: sql`${words.name}`.as("name"),
    authorName: sql`${words.author}`.as("author_name"),
    about: sql`${words.about}`.as("about"),
    tags: sql`${JSON.stringify(words.tags)}`.as("tags"),
    source: sql`${source}`.as("source"),
    settings: sql`${settings && JSON.stringify(settings)}`.as("settings"),
  };
}

const insertVersion = (db: Database, sending: Sending) =>
  db
    .insert(versions)
    .select(
      db
        .select({
          moduleId: shared.id,
          number: sql<number>`(select coalesce(max(number), 0) + 1
            from shared_module_version where module_id = ${sending.module})`.as(
            "number",
          ),
          ...contentColumns(sending),
          state: sql`'waiting'`.as("state"),
          sentAt: sql`${sending.seconds}`.as("sent_at"),
          reviewedAt: sql`null`.as("reviewed_at"),
          reviewedBy: sql`null`.as("reviewed_by"),
          note: sql`null`.as("note"),
        })
        .from(shared)
        .where(and(mineOf(sending), mayGoOn(db, sending))),
    )
    .returning({ number: versions.number });

/** Why nothing was sent. */
const whyNotSent = Effect.fnUntraced(function* (
  db: Database,
  { module, user, content }: Sending,
) {
  const [there] = yield* Effect.promise(() =>
    db
      .select({
        userId: shared.userId,
        kind: shared.kind,
        stoppedAt: shared.stoppedAt,
      })
      .from(shared)
      .where(eq(shared.id, module)),
  );
  if (!there) return new SharesTooMany();
  if (there.userId !== user || there.kind !== content._tag) {
    return new SharedModuleNotFound();
  }
  return there.stoppedAt === null
    ? new SharesTooMany()
    : new SharedModuleStopped();
});

/** Sends a module for the first time, or its next version. */
export const sendVersion = Effect.fnUntraced(function* (
  db: Database,
  user: string,
  sent: NewVersion,
) {
  const { content } = sent;
  // They go on the photos of others.
  if (
    content._tag === "preset" &&
    faultsOfSettings(content.modules).length > 0
  ) {
    return yield* new UnfitSettings();
  }
  const seconds = Math.floor((yield* timeNow).getTime() / 1000);
  const sending = { ...sent, user, seconds };
  const [, , [version]] = yield* Effect.promise(() =>
    db.batch([
      insertModule(db, sending),
      emptyOlder(db, sending),
      insertVersion(db, sending),
    ]),
  );
  if (version) return version.number;
  return yield* Effect.flatMap(whyNotSent(db, sending), Effect.fail);
});

/** What everyone can add, and what no device may use any more. */
export const listMarket = Effect.fnUntraced(function* (db: Database) {
  const [rows, stopped] = yield* Effect.promise(() =>
    db.batch([
      db
        .select({ version: versions, added: shared.addedCount })
        .from(shared)
        .innerJoin(
          versions,
          and(
            eq(versions.moduleId, shared.id),
            eq(versions.number, shownNumber(db)),
          ),
        )
        .where(isOpen)
        .orderBy(asc(shared.id)),
      db
        .select({
          module: shared.id,
          reason: sql<string>`coalesce(${shared.stopReason}, '')`,
        })
        .from(shared)
        .where(sql`${shared.stoppedAt} is not null`)
        .orderBy(asc(shared.id)),
    ]),
  );
  return {
    modules: Array.getSomes(
      rows.map(({ version, added }) =>
        Option.map(readVersion(version), (read) => ({
          ...{ module: version.moduleId, added },
          ...read,
        })),
      ),
    ),
    stopped,
  } satisfies Market;
});

/** What someone shared, the latest first, with how it fared. */
export const listSent = Effect.fnUntraced(function* (
  db: Database,
  user: string,
) {
  const last = db
    .select({ number: sql<number>`max(${newer.number})` })
    .from(newer)
    .where(eq(newer.moduleId, shared.id));
  const rows = yield* Effect.promise(() =>
    db
      .select({
        version: versions,
        module: shared,
        shown: sql<number | null>`(${shownNumber(db)})`,
      })
      .from(shared)
      .innerJoin(
        versions,
        and(eq(versions.moduleId, shared.id), eq(versions.number, last)),
      )
      .where(eq(shared.userId, user))
      .orderBy(desc(versions.sentAt), asc(shared.id)),
  );
  return Array.getSomes(
    rows.map(({ version, module, shown }) =>
      Option.map(wordsOf(version), (words): SentModule => ({
        ...{ module: module.id, number: version.number, words },
        ...{ state: version.state, note: version.note },
        shown: module.leftAt || module.stoppedAt ? null : shown,
        stopped: module.stoppedAt && (module.stopReason ?? ""),
        added: module.addedCount,
      })),
    ),
  );
});

/** Offers it to nobody any more. Who has it keeps it. */
export const leaveMarket = Effect.fnUntraced(function* (
  db: Database,
  user: string,
  module: string,
) {
  const now = yield* timeNow;
  const mine = and(eq(shared.id, module), eq(shared.userId, user));
  const [left] = yield* Effect.promise(() =>
    db.batch([
      db
        .update(shared)
        .set({ leftAt: now })
        .where(mine)
        .returning({ id: shared.id }),
      db
        .update(versions)
        .set({ ...emptied, state: "replaced" })
        .where(
          and(
            eq(versions.moduleId, module),
            eq(versions.state, "waiting"),
            sql`exists (select 1 from ${shared} where ${mine})`,
          ),
        ),
    ]),
  );
  if (left.length === 0) return yield* new SharedModuleNotFound();
});

/** One more added it. Of one that is not offered, nothing is counted. */
export const countAdded = (db: Database, module: string) =>
  Effect.asVoid(
    Effect.promise(() =>
      db
        .update(shared)
        .set({ addedCount: sql`${shared.addedCount} + 1` })
        .where(
          and(
            eq(shared.id, module),
            isOpen,
            sql`(${shownNumber(db)}) is not null`,
          ),
        ),
    ),
  );

/** Says what is wrong with one. Said again, the last words count. */
export const reportModule = Effect.fnUntraced(function* (
  db: Database,
  user: string,
  module: string,
  reason: string,
) {
  const now = yield* timeNow;
  const kept = yield* Effect.promise(() =>
    db
      .insert(reports)
      .select(
        db
          .select({
            moduleId: shared.id,
            reportedBy: sql`${user}`.as("reported_by"),
            reason: sql`${reason}`.as("reason"),
            reportedAt: sql`${Math.floor(now.getTime() / 1000)}`.as(
              "reported_at",
            ),
          })
          .from(shared)
          .where(
            and(
              eq(shared.id, module),
              isNull(shared.stoppedAt),
              // Who added it can still have one that its author took away.
              sql`(${shownNumber(db)}) is not null`,
            ),
          ),
      )
      .onConflictDoUpdate({
        target: [reports.moduleId, reports.reportedBy],
        set: {
          reason: sql`excluded.reason`,
          reportedAt: sql`excluded.reported_at`,
        },
      })
      .returning({ module: reports.moduleId }),
  );
  if (kept.length === 0) return yield* new SharedModuleNotFound();
});

const lastWords = (db: Database) =>
  db
    .select({ name: newer.name })
    .from(newer)
    .where(eq(newer.moduleId, shared.id))
    .orderBy(desc(newer.number))
    .limit(1);

/** Versions that wait, each with the one that everyone has now. */
function selectWaiting(db: Database) {
  const before = alias(versions, "before");
  return db
    .select({ version: versions, before })
    .from(versions)
    .innerJoin(shared, eq(shared.id, versions.moduleId))
    .leftJoin(
      before,
      and(eq(before.moduleId, shared.id), eq(before.number, shownNumber(db))),
    )
    .where(eq(versions.state, "waiting"))
    .orderBy(asc(versions.sentAt), asc(versions.moduleId));
}

const lastName = (db: Database) =>
  sql<string>`coalesce((${lastWords(db)}), '')`;

const selectReported = (db: Database) =>
  db
    .select({ module: shared.id, name: lastName(db), reason: reports.reason })
    .from(reports)
    .innerJoin(shared, eq(shared.id, reports.moduleId))
    .orderBy(asc(shared.id), asc(reports.reportedAt));

const selectStopped = (db: Database) =>
  db
    .select({
      ...{ module: shared.id, name: lastName(db) },
      reason: sql<string>`coalesce(${shared.stopReason}, '')`,
    })
    .from(shared)
    .where(sql`${shared.stoppedAt} is not null`)
    .orderBy(asc(shared.id));

/** All that an admin has to look at. */
export const listToReview = Effect.fnUntraced(function* (db: Database) {
  const [rows, said, stopped] = yield* Effect.promise(() =>
    // Not a batch, which mixes up two columns of the same name.
    Promise.all([selectWaiting(db), selectReported(db), selectStopped(db)]),
  );
  return {
    waiting: Array.getSomes(
      rows.map(({ version, before }) =>
        Option.map(readVersion(version), (read) => ({
          ...{ module: version.moduleId, sentAt: version.sentAt.getTime() },
          ...read,
          before: before && Option.getOrNull(readVersion(before)),
        })),
      ),
    ),
    reported: Object.entries(Array.groupBy(said, ({ module }) => module)).map(
      ([module, some]) => ({
        ...{ module, name: some[0].name },
        reasons: some.map(({ reason }) => reason),
      }),
    ),
    stopped,
  } satisfies Review;
});

/** A version that an admin saw. */
export interface SeenVersion {
  readonly module: string;
  readonly number: number;
}

const waitingAs = ({ module, number }: SeenVersion) =>
  and(
    eq(versions.moduleId, module),
    eq(versions.number, number),
    eq(versions.state, "waiting"),
  );

/** Lets everyone have the version that an admin saw. */
export const acceptVersion = Effect.fnUntraced(function* (
  db: Database,
  admin: string,
  seen: SeenVersion,
) {
  const reviewedAt = yield* timeNow;
  const [, accepted] = yield* Effect.promise(() =>
    db.batch([
      // Its author sent it after taking the module away, so it is back.
      db
        .update(shared)
        .set({ leftAt: null })
        .where(
          and(
            eq(shared.id, seen.module),
            sql`exists (select 1 from ${versions} where ${waitingAs(seen)})`,
          ),
        ),
      db
        .update(versions)
        .set({ state: "accepted", reviewedAt, reviewedBy: admin })
        .where(waitingAs(seen))
        .returning({ number: versions.number }),
    ]),
  );
  if (accepted.length === 0) return yield* new NoLongerWaiting();
});

/** Sends a version back to its author, with what is wrong with it. */
export const returnVersion = Effect.fnUntraced(function* (
  db: Database,
  admin: string,
  seen: SeenVersion,
  note: string,
) {
  const reviewedAt = yield* timeNow;
  const returned = yield* Effect.promise(() =>
    db
      .update(versions)
      .set({ state: "returned", reviewedAt, reviewedBy: admin, note })
      .where(waitingAs(seen))
      .returning({ number: versions.number }),
  );
  if (returned.length === 0) return yield* new NoLongerWaiting();
});

/** Takes it from everyone, on every device that has it. */
export const stopModule = Effect.fnUntraced(function* (
  db: Database,
  admin: string,
  module: string,
  stopReason: string,
) {
  const stoppedAt = yield* timeNow;
  const [stopped] = yield* Effect.promise(() =>
    db.batch([
      db
        .update(shared)
        .set({ stoppedAt, stoppedBy: admin, stopReason })
        .where(eq(shared.id, module))
        .returning({ id: shared.id }),
      db
        .update(versions)
        .set({ ...emptied, state: "replaced" })
        .where(
          and(eq(versions.moduleId, module), eq(versions.state, "waiting")),
        ),
      db.delete(reports).where(eq(reports.moduleId, module)),
    ]),
  );
  if (stopped.length === 0) return yield* new SharedModuleNotFound();
});

/** Gives one back that was stopped by mistake, as it was. */
export const resumeModule = Effect.fnUntraced(function* (
  db: Database,
  module: string,
) {
  const resumed = yield* Effect.promise(() =>
    db
      .update(shared)
      .set({ stoppedAt: null, stoppedBy: null, stopReason: null })
      .where(eq(shared.id, module))
      .returning({ id: shared.id }),
  );
  if (resumed.length === 0) return yield* new SharedModuleNotFound();
});

/** Nothing is wrong with it after all. */
export const dismissReports = (db: Database, module: string) =>
  Effect.asVoid(
    Effect.promise(() =>
      db.delete(reports).where(eq(reports.moduleId, module)),
    ),
  );
