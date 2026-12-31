import type { Stores } from "./stores";
import { env } from "cloudflare:workers";
import { Effect } from "effect";
import { letGo } from "./boites/boites-server";
import { createD1Database } from "./db";
import { decided } from "./decided";
import { letGoPolicy } from "./policy";

/** The stores of this Worker, which it has only during a request. */
export const workerStores = (): Stores => {
  const policy = Effect.runSync(decided(letGoPolicy));
  return {
    db: createD1Database(),
    bucket: env.BUCKET,
    letGo: (keep) => letGo(keep, policy),
    policy,
  };
};
