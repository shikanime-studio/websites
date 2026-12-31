import type {
  KeptContent,
  Market,
  OpenedModule,
  Review,
  SentModule,
  SharedWords,
} from "@shikanime-studio/fade-sdk/shared-module";
import type { Database } from "@shikanime-studio/platform";
import type { SQL } from "drizzle-orm";
import {
  KeptContentSchema,
  NoLongerWaiting,
  SharedModuleNotFound,
  WordsSchema,
} from "@shikanime-studio/fade-sdk/shared-module";
import { and, asc, desc, eq, exists, inArray, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { Array, Clock, Effect, Option, Schema } from "effect";
import {
  sharedModuleReports as reports,
  sharedModules as shared,
  sharedModuleVersions as versions,
} from "../../schema";
import { dropUnnamed } from "./version-pictures";

/**
 * What people share, in Fade's database. Each change says in its own statement
 * who may make it, and of what: an admin accepts the version that they saw, and
 * not the one that came in between.
 */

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
const shownNumber = (db: Database.Db) =>
  db
    .select({ number: sql<number>`max(${newer.number})` })
    .from(newer)
    .where(and(eq(newer.moduleId, shared.id), eq(newer.state, "accepted")));

/** Whether there is a version of a module that is one of these. */
export const hasVersion = (
  db: Database.Db,
  states: readonly Version["state"][],
): SQL =>
  exists(
    db
      .select({ one: sql`1` })
      .from(newer)
      .where(and(eq(newer.moduleId, shared.id), inArray(newer.state, states))),
  );

const isOpen = and(isNull(shared.leftAt), isNull(shared.stoppedAt));

/** What anyone can add, by its link or from the marketplace. Never two. */
const toAdd = ["accepted", "linked"] as const;

/** Nothing of a version that nobody looks at any more is kept. */
export const emptied = { source: null, settings: null } as const;

/** What everyone can add, and what no device may use any more. */
export const listMarket = Effect.fnUntraced(function* (db: Database.Db) {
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

/** What is behind a link, for who has it. */
export const openModule = Effect.fnUntraced(function* (
  db: Database.Db,
  module: string,
) {
  const rows = yield* Effect.promise(() =>
    db
      .select({ version: versions, added: shared.addedCount })
      .from(shared)
      .innerJoin(versions, eq(versions.moduleId, shared.id))
      .where(and(eq(shared.id, module), isOpen, inArray(versions.state, toAdd)))
      .orderBy(desc(versions.number))
      .limit(1),
  );
  const [opened] = Array.getSomes(
    rows.map(({ version, added }) =>
      Option.map(readVersion(version), (read): OpenedModule => ({
        ...{ module, added, ...read },
        state: version.state === "linked" ? "linked" : "accepted",
      })),
    ),
  );
  return opened ?? (yield* new SharedModuleNotFound());
});

/** What someone shared, the latest first, with how it fared. */
export const listSent = Effect.fnUntraced(function* (
  db: Database.Db,
  user: string,
) {
  // What the studio does with one matters more than a link that came after it.
  const last = db
    .select({ number: newer.number })
    .from(newer)
    .where(eq(newer.moduleId, shared.id))
    .orderBy(
      desc(inArray(newer.state, ["waiting", "returned"])),
      desc(newer.number),
    )
    .limit(1);
  const linked = db
    .select({ number: newer.number })
    .from(newer)
    .where(and(eq(newer.moduleId, shared.id), eq(newer.state, "linked")));
  const rows = yield* Effect.promise(() =>
    db
      .select({
        version: versions,
        module: shared,
        shown: sql<number | null>`(${shownNumber(db)})`,
        linked: sql<number | null>`(${linked})`,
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
    rows.map(({ version, module, shown, linked }) =>
      Option.map(wordsOf(version), (words): SentModule => ({
        ...{ module: module.id, number: version.number, words },
        ...{ state: version.state, note: version.note },
        shown: module.leftAt || module.stoppedAt ? null : shown,
        linked: module.stoppedAt ? null : linked,
        stopped: module.stoppedAt && (module.stopReason ?? ""),
        added: module.addedCount,
      })),
    ),
  );
});

/** Offers it to nobody any more. Who has it keeps it. */
export const leaveMarket = Effect.fnUntraced(function* (
  db: Database.Db,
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
            inArray(versions.state, ["waiting", "linked"]),
            sql`exists (select 1 from ${shared} where ${mine})`,
          ),
        ),
      dropUnnamed(db, module),
    ]),
  );
  if (left.length === 0) return yield* new SharedModuleNotFound();
});

/** One more added it. Of one that is not offered, nothing is counted. */
export const countAdded = (db: Database.Db, module: string) =>
  Effect.asVoid(
    Effect.promise(() =>
      db
        .update(shared)
        .set({ addedCount: sql`${shared.addedCount} + 1` })
        .where(and(eq(shared.id, module), isOpen, hasVersion(db, toAdd))),
    ),
  );

/** Says what is wrong with one. Said again, the last words count. */
export const reportModule = Effect.fnUntraced(function* (
  db: Database.Db,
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
              hasVersion(db, toAdd),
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

const lastWords = (db: Database.Db) =>
  db
    .select({ name: newer.name })
    .from(newer)
    .where(eq(newer.moduleId, shared.id))
    .orderBy(desc(newer.number))
    .limit(1);

/** Versions that wait, each with the one that everyone has now. */
function selectWaiting(db: Database.Db) {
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

const lastName = (db: Database.Db) =>
  sql<string>`coalesce((${lastWords(db)}), '')`;

const selectReported = (db: Database.Db) =>
  db
    .select({ module: shared.id, name: lastName(db), reason: reports.reason })
    .from(reports)
    .innerJoin(shared, eq(shared.id, reports.moduleId))
    .orderBy(asc(shared.id), asc(reports.reportedAt));

const selectStopped = (db: Database.Db) =>
  db
    .select({
      ...{ module: shared.id, name: lastName(db) },
      reason: sql<string>`coalesce(${shared.stopReason}, '')`,
    })
    .from(shared)
    .where(sql`${shared.stoppedAt} is not null`)
    .orderBy(asc(shared.id));

/** All that an admin has to look at. */
export const listToReview = Effect.fnUntraced(function* (db: Database.Db) {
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
  db: Database.Db,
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
      // Its link leads to the accepted one from now on.
      db
        .update(versions)
        .set({ ...emptied, state: "replaced" })
        .where(
          and(
            eq(versions.moduleId, seen.module),
            eq(versions.state, "linked"),
            exists(
              db
                .select({ one: sql`1` })
                .from(newer)
                .where(
                  and(
                    eq(newer.moduleId, seen.module),
                    eq(newer.number, seen.number),
                    eq(newer.state, "accepted"),
                  ),
                ),
            ),
          ),
        ),
      dropUnnamed(db, seen.module),
    ]),
  );
  if (accepted.length === 0) return yield* new NoLongerWaiting();
});

/** Sends a version back to its author, with what is wrong with it. */
export const returnVersion = Effect.fnUntraced(function* (
  db: Database.Db,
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
  db: Database.Db,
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
      dropUnnamed(db, module),
      db.delete(reports).where(eq(reports.moduleId, module)),
    ]),
  );
  if (stopped.length === 0) return yield* new SharedModuleNotFound();
});

/** Gives one back that was stopped by mistake, as it was. */
export const resumeModule = Effect.fnUntraced(function* (
  db: Database.Db,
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
export const dismissReports = (db: Database.Db, module: string) =>
  Effect.asVoid(
    Effect.promise(() =>
      db.delete(reports).where(eq(reports.moduleId, module)),
    ),
  );
