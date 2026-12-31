import type { StorageKind } from "@shikanime-studio/boites-sdk/boxes";
import type { Unavailable } from "@shikanime-studio/vfs";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import type { Effect } from "effect";
import type { Schema } from "../schema";
import type { StorePolicy } from "./policy";
import type { Storages } from "./storages";
import { eq, sql } from "drizzle-orm";
import { boxes, entries } from "../schema";

/** Where Boites keeps everything: names in D1, contents in storages. */
export interface Store {
  readonly db: DrizzleD1Database<Schema>;
  readonly storages: Storages;
  /** The bytes that someone with room can keep in all their boxes for free. */
  readonly quotaOf: (person: string) => Effect.Effect<number, Unavailable>;
  /** The bytes that they can keep past that, with the credit they added. */
  readonly creditRoomOf: (person: string) => Effect.Effect<number>;
  /** The bytes that everyone can keep together. */
  readonly mostOfAll: Effect.Effect<number>;
  readonly policy: StorePolicy;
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
}

/** A time in a statement, as the columns keep it. */
export const asKept = (at: number) =>
  sql.param(new Date(at), entries.modifiedAt);

/** Counts one more change. First in a batch, whose statements are one change. */
export const countChange = ({ db }: Store, { id }: OpenBox) =>
  db
    .update(boxes)
    .set({ lastChange: sql`last_change + 1` })
    .where(eq(boxes.id, id));

/** The number that `countChange` gave, for the rest of its batch. */
export const thisChange = ({ id }: OpenBox) =>
  sql<number>`(select last_change from box where id = ${id})`;
