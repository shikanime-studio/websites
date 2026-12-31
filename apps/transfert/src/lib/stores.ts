import type { DrizzleD1Database } from "drizzle-orm/d1";
import type { Schema } from "../schema";

/** Where links are kept: what is known of them in D1, their files in R2. */
export interface Stores {
  readonly db: DrizzleD1Database<Schema>;
  readonly bucket: R2Bucket;
}
