import type { Stores } from "./stores";
import { Effect } from "effect";
import { openBucket, openDatabase } from "../platform";
import { letGo } from "./boites/boites-server";
import { decided } from "./decided";
import { letGoPolicy } from "./policy";

/** The stores of this Worker, which it has only during a request. */
export const workerStores = (): Stores => {
  const policy = Effect.runSync(decided(letGoPolicy));
  return {
    db: openDatabase(),
    bucket: openBucket(),
    letGo: (keep) => letGo(keep, policy),
    policy,
  };
};
