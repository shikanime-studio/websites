import type { Database } from "@shikanime-studio/platform";
import type { Effect } from "effect";
import type { Keep } from "./boites/keeping";
import type { Bucket } from "./bucket";
import type { LetGoPolicy } from "./policy";
import { eq } from "drizzle-orm";
import { transferFiles } from "../schema";

/** Where links are kept: what is known of them in a database, their files in a bucket. */
export interface Stores {
  readonly db: Database.Db;
  readonly bucket: Bucket;
  /** Has Boites forget the files that it kept for a link. */
  readonly letGo: (keep: Keep) => Effect.Effect<void, unknown>;
  readonly policy: Pick<LetGoPolicy, "mostLetGo" | "letGoTogether">;
}

/** The files that take room here. Those in Boites take that of their sender. */
export const inBucket = eq(transferFiles.storedIn, "bucket");
