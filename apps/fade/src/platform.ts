import type { DrizzleD1Database } from "drizzle-orm/d1";
import type { Schema } from "./schema";
import { env } from "cloudflare:workers";
import { drizzle } from "drizzle-orm/d1";

/**
 * All that Fade has from Cloudflare, under names that say what it is for. Only
 * the room of the devices knows the host too, as it is a part of it.
 */

export { tracing } from "cloudflare:workers";

/** What this app is told where it runs. It is read with `Settings`. */
export const told: object = env;

/** The database of this app. */
export type Database = DrizzleD1Database<Schema>;

export const openDatabase = (): Database => drizzle<Schema>(env.DB);

/** How often something may be asked. */
export const paces = {
  people: env.PEOPLE_PACE,
  addresses: env.ADDRESS_PACE,
};

/** Where the devices of one person find each other. */
export const deviceRoomOf = (userId: string) =>
  env.DEVICE_ROOMS.getByName(userId);
