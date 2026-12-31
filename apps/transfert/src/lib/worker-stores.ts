import type { Stores } from "./stores";
import { env } from "cloudflare:workers";
import { letGo } from "./boites/boites-server";
import { createD1Database } from "./db";

/** The stores of this Worker, which it has only during a request. */
export const workerStores = (): Stores => ({
  db: createD1Database(),
  bucket: env.BUCKET,
  letGo,
});
