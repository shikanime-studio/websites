import type { NewVersion } from "@shikanime-studio/fade-sdk/shared-module";
import type { Database } from "@shikanime-studio/platform";
import type { SQL } from "drizzle-orm";
import {
  AlreadyOnMarket,
  SharedModuleNotFound,
  SharedModuleStopped,
  SharesTooMany,
  UnfitSettings,
} from "@shikanime-studio/fade-sdk/shared-module";
import { and, count, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { Clock, Effect } from "effect";
import {
  sharedModules as shared,
  sharedModuleVersions as versions,
} from "../../schema";
import { emptied, hasVersion } from "./market-store";
import { faultsOfSettings } from "./settings-faults";
import {
  addPicture,
  checkPictures,
  dropUnnamed,
  hasRoom,
} from "./version-pictures";

/**
 * Sending a module, in one step that a second device can't come between. Each
 * statement says itself whether it may be done, so all of them are, or none.
 */

/** The most that one person shares. */
export const MostShared = 50;
/** How often one module can be sent. */
export const MostVersions = 200;

interface Sending extends NewVersion {
  readonly user: string;
  /** In seconds. */
  readonly now: number;
}

const sent = alias(versions, "sent");

/** Theirs, of the same kind, and not stopped. */
const isTheirs = ({ module, user, content }: Sending) =>
  and(
    eq(shared.id, module),
    eq(shared.userId, user),
    eq(shared.kind, content._tag),
    isNull(shared.stoppedAt),
  );

/** Everyone has it from the marketplace, so nobody needs a link to another. */
const isOffered = (db: Database.Db) =>
  and(isNull(shared.leftAt), hasVersion(db, ["accepted"]));

const mayGoOn = (db: Database.Db, sending: Sending): SQL => {
  const times = db
    .select({ count: count() })
    .from(sent)
    .where(eq(sent.moduleId, sending.module));
  const isFree =
    sending.audience === "link" ? sql`not (${isOffered(db)})` : sql`true`;
  return sql`exists (select 1 from ${shared}
      where ${isTheirs(sending)} and ${isFree})
    and (${times}) < ${MostVersions}
    and ${hasRoom(db, sending.user, sending.pictures ?? [])}`;
};

/** The first time, while they have room for one more. */
const addModule = (
  db: Database.Db,
  { module, user, content, now, pictures = [] }: Sending,
) =>
  db
    .insert(shared)
    .select(
      // The columns come in the order of the table.
      sql`select ${module}, ${user}, ${content._tag}, 0, ${now}, null, null,
          null, null
        where (select count(*) from ${shared} where user_id = ${user})
          < ${MostShared} and ${hasRoom(db, user, pictures)}`,
    )
    .onConflictDoNothing();

/** What the new one takes the place of. One that waits goes on without a link. */
const replaces = {
  link: ["linked", "returned", "accepted"],
  market: ["waiting", "returned"],
} as const satisfies Record<NewVersion["audience"], readonly string[]>;

const replaceOlder = (db: Database.Db, sending: Sending) =>
  db
    .update(versions)
    .set({ ...emptied, state: "replaced" })
    .where(
      and(
        eq(versions.moduleId, sending.module),
        inArray(versions.state, replaces[sending.audience]),
        mayGoOn(db, sending),
      ),
    );

const settingsOf = (content: NewVersion["content"]) =>
  content._tag === "preset" ? content.modules : content.shown;

const addVersion = (db: Database.Db, sending: Sending) => {
  const { module, words, content, audience, now } = sending;
  const source = content._tag === "effect" ? content.source : null;
  const settings = settingsOf(content);
  return db
    .insert(versions)
    .select(
      db
        .select({
          moduleId: shared.id,
          number: sql<number>`(select coalesce(max(number), 0) + 1
            from shared_module_version where module_id = ${module})`.as(
            "number",
          ),
          name: sql`${words.name}`.as("name"),
          authorName: sql`${words.author}`.as("author_name"),
          about: sql`${words.about}`.as("about"),
          tags: sql`${JSON.stringify(words.tags)}`.as("tags"),
          source: sql`${source}`.as("source"),
          settings: sql`${settings ? JSON.stringify(settings) : null}`.as(
            "settings",
          ),
          state: sql`${audience === "link" ? "linked" : "waiting"}`.as("state"),
          sentAt: sql`${now}`.as("sent_at"),
          reviewedAt: sql`null`.as("reviewed_at"),
          reviewedBy: sql`null`.as("reviewed_by"),
          note: sql`null`.as("note"),
        })
        .from(shared)
        .where(and(isTheirs(sending), mayGoOn(db, sending))),
    )
    .returning({ number: versions.number });
};

/** A link to one that they took away once brings it back, for who has it. */
const bringBack = (db: Database.Db, module: string) =>
  db
    .update(shared)
    .set({ leftAt: null })
    .where(
      and(
        eq(shared.id, module),
        isNotNull(shared.leftAt),
        hasVersion(db, ["linked"]),
      ),
    );

/** Why nothing was sent. */
const refusal = Effect.fnUntraced(function* (
  db: Database.Db,
  { module, user, content, audience }: Sending,
) {
  const [there] = yield* Effect.promise(() =>
    db
      .select({
        userId: shared.userId,
        kind: shared.kind,
        stoppedAt: shared.stoppedAt,
        offered: sql<number>`(${isOffered(db)})`,
      })
      .from(shared)
      .where(eq(shared.id, module)),
  );
  if (!there) return yield* new SharesTooMany();
  if (there.userId !== user || there.kind !== content._tag) {
    return yield* new SharedModuleNotFound();
  }
  if (there.stoppedAt !== null) return yield* new SharedModuleStopped();
  return yield* audience === "link" && there.offered
    ? new AlreadyOnMarket()
    : new SharesTooMany();
});

/** Sends a module for the first time, or its next version. */
export const sendVersion = Effect.fnUntraced(function* (
  db: Database.Db,
  user: string,
  version: NewVersion,
) {
  const { content, module } = version;
  // They go on the photos of others.
  if (
    content._tag === "preset" &&
    faultsOfSettings(content.modules).length > 0
  ) {
    return yield* new UnfitSettings();
  }
  yield* checkPictures(version);
  const now = Math.floor((yield* Clock.currentTimeMillis) / 1000);
  const sending = { ...version, user, now };
  const [, , made] = yield* Effect.promise(() =>
    db.batch([
      addModule(db, sending),
      replaceOlder(db, sending),
      addVersion(db, sending),
      bringBack(db, module),
      ...(version.pictures ?? []).map((one) => addPicture(db, sending, one)),
      dropUnnamed(db, module),
    ]),
  );
  return made[0]?.number ?? (yield* refusal(db, sending));
});
