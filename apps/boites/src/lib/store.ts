import type { StorageKind } from "@shikanime-studio/boites-sdk/boxes";
import type { BoxPeople, May } from "@shikanime-studio/boites-sdk/people";
import type { Unavailable } from "@shikanime-studio/vfs";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import type { Effect } from "effect";
import type { Schema } from "../schema";
import type { Storages } from "./storages";
import { eq, sql } from "drizzle-orm";
import { boxes, entries } from "../schema";

/** Where Boites keeps everything: names in D1, contents in storages. */
export interface Store {
  readonly db: DrizzleD1Database<Schema>;
  readonly storages: Storages;
  /** The bytes that someone with room can keep in all their boxes. */
  readonly quotaOf: (person: string) => Effect.Effect<number, Unavailable>;
  /** The bytes that everyone can keep together. */
  readonly mostOfAll: number;
  /** The apps whose boxes are for several people, and what says who they are. */
  readonly peopleOf: ReadonlyMap<string, (typeof BoxPeople)["Service"]>;
}

/** A box that was opened, so whoever asks may use it. */
export interface OpenBox {
  readonly id: string;
  /** Whose room its files take. */
  readonly owner: string;
  /** Where its new files go. */
  readonly storage: StorageKind;
  /** Whether they have room there. Without it, files only leave. */
  readonly room: "none" | "some";
  /** Who opened it, by their id in Accounts. Null for an app by itself. */
  readonly asker: string | null;
  readonly may: May;
}

export const Day = 24 * 60 * 60 * 1000;

/** A time in a statement, as the columns keep it. */
export const asKept = (at: number) =>
  sql.param(new Date(at), entries.modifiedAt);

/** Counts one more change. First in a batch, whose statements are one change. */
export const countChange = ({ db }: Store, { id }: Pick<OpenBox, "id">) =>
  db
    .update(boxes)
    .set({ lastChange: sql`last_change + 1` })
    .where(eq(boxes.id, id));

/** The number that `countChange` gave, for the rest of its batch. */
export const thisChange = ({ id }: Pick<OpenBox, "id">) =>
  sql<number>`(select last_change from box where id = ${id})`;
