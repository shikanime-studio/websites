import type { Schema } from "./schema";
import { env } from "cloudflare:workers";
import { drizzle } from "drizzle-orm/d1";

/**
 * All that Support has from Cloudflare, under names that say what it is for.
 * No other file knows who runs this app.
 */

export { tracing, waitUntil } from "cloudflare:workers";

/** What this app is told where it runs. It is read with `Settings`. */
export const told: object = env;

/** The database of this app. */
export const openDatabase = () => drizzle<Schema>(env.DB);

/** How often something may be asked. */
export const paces = {
  people: env.PEOPLE_PACE,
  addresses: env.ADDRESS_PACE,
  /** Feedback from one address, and answers of one person. */
  feedback: env.FEEDBACK_PACE,
};
