import type { Unavailable } from "@shikanime-studio/vfs";
import type { GoogleContents } from "@shikanime-studio/vfs/google";
import type { SQL } from "drizzle-orm";
import type { DriveUser } from "./drive-owner";
import type { DriveFiles, DriveSpace } from "./drive-store";
import { sql } from "drizzle-orm";
import { Effect } from "effect";
import { accounts } from "../../schema";
import { attempt } from "./attempt";
import { hasDrive } from "./drive-owner";

/** Where people keep their files: in our storage, or in their Google Drive. */
export interface Hosting {
  /** The addresses of who has room in our storage. */
  readonly owners: string | undefined;
  /** What they can keep there. */
  readonly quota: (userId: string) => Effect.Effect<number, Unavailable>;
  /** What everyone can keep there together, links included. */
  readonly mostOfAll: Effect.Effect<number>;
  /** Someone's Google Drive. Undefined where nobody can connect one. */
  readonly google: ((userId: string) => GoogleContents) | undefined;
}

export const GoogleProvider = "google";
/** Only the files that this app makes, and nothing else of the drive. */
export const GoogleScope = "https://www.googleapis.com/auth/drive.file";

/**
 * Whether someone connected their Google Drive, in a statement. They can link
 * an account of Google and refuse the files: then it has no such scope.
 */
export const isLinked = (userId: SQL | string) =>
  sql<number>`exists (select 1 from ${accounts} as linked
    where linked.user_id = ${userId}
    and linked.provider_id = ${GoogleProvider}
    and ' ' || replace(linked.scope, ',', ' ') || ' '
      like ${`% ${GoogleScope} %`})`;

export const hasLinked = (db: DriveFiles["db"], userId: string) =>
  Effect.map(
    attempt(() =>
      db.get<{ linked: number }>(sql`select ${isLinked(userId)} as linked`),
    ),
    ({ linked }) => Boolean(linked),
  );

/** The drive of someone, or null for who has none. */
export function hostedBy(
  { owners, quota, mostOfAll, google }: Hosting,
  user: DriveUser,
  hasGoogle: boolean,
): DriveSpace | null {
  const { id } = user;
  if (google && hasGoogle) {
    return { id, quota: quota(id), mostOfAll, google: google(id) };
  }
  return hasDrive(user, owners) ? { id, quota: quota(id), mostOfAll } : null;
}
