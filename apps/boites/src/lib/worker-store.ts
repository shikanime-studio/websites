import type { Store } from "./store";
import { limitOf } from "@shikanime-studio/flags/server";
import { Settings } from "@shikanime-studio/std";
import { env } from "cloudflare:workers";
import { Effect } from "effect";
import { hasGoogle } from "./auth";
import { PAGE_POLICY } from "./config";
import { creditRoomOf } from "./credit/credit-room";
import { workerCredit } from "./credit/worker-credit";
import { createD1Database } from "./db";
import { googleOf } from "./google/google-of";
import { workerPolicy } from "./policy";
import { r2Storage } from "./r2-storage";
import { studioRoom } from "./studio-room";

const policyNow = Effect.map(Settings.decided(env)(workerPolicy), (policy) => ({
  ...policy,
  binKeptFor: PAGE_POLICY.binKeptFor,
}));

/** Where this Worker keeps everything. */
export const workerStore = (): Store => {
  const db = createD1Database();
  const policy = Effect.runSync(policyNow);
  return {
    db,
    storages: {
      studio: r2Storage(env.BUCKET),
      google: hasGoogle() ? "offered" : "unavailable",
      // Google is the only one yet.
      ownOf: (person) => googleOf({ db, policy }, person),
    },
    quotaOf: (person) =>
      limitOf({ binding: env.FLAGS, person, limit: "boxBytes" }),
    creditRoomOf: (who) =>
      Effect.provide(creditRoomOf(who, policy), workerCredit),
    mostOfAll: studioRoom(env.STUDIO_ROOM_BYTES),
    policy,
  };
};
