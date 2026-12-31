import type { DrizzleD1Database } from "drizzle-orm/d1";
import type { Effect } from "effect";
import type { Schema } from "../schema";
import type { Keep } from "./boites/keeping";
import type { LetGoPolicy } from "./policy";
import { eq } from "drizzle-orm";
import { transferFiles } from "../schema";

/** Where links are kept: what is known of them in D1, their files in R2. */
export interface Stores {
  readonly db: DrizzleD1Database<Schema>;
  readonly bucket: R2Bucket;
  /** Has Boites forget the files that it kept for a link. */
  readonly letGo: (keep: Keep) => Effect.Effect<void, unknown>;
  readonly policy: Pick<LetGoPolicy, "mostLetGo" | "letGoTogether">;
}

/** The files that take room here. Those in Boites take that of their sender. */
export const inBucket = eq(transferFiles.storedIn, "bucket");
