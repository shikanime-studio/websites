import type { Store } from "./store";
import { limitOf, studioLimitOf } from "@shikanime-studio/flags/server";
import { Settings } from "@shikanime-studio/std";
import { Effect } from "effect";
import { bucket, flags, openDatabase, told } from "../platform";
import { hasGoogle } from "./auth";
import { PAGE_POLICY } from "./config";
import { creditRoomOf } from "./credit/credit-room";
import { workerCredit } from "./credit/worker-credit";
import { googleOf } from "./google/google-of";
import { workerPolicy } from "./policy";
import { r2Storage } from "./r2-storage";

const policyNow = Effect.map(
  Settings.decided(told)(workerPolicy),
  (policy) => ({
    ...policy,
    binKeptFor: PAGE_POLICY.binKeptFor,
  }),
);

/** Where this Worker keeps everything. */
export const workerStore = (): Store => {
  const db = openDatabase();
  const policy = Effect.runSync(policyNow);
  return {
    db,
    storages: {
      studio: r2Storage(bucket),
      google: hasGoogle() ? "offered" : "unavailable",
      // Google is the only one yet.
      ownOf: (person) => googleOf({ db, policy }, person),
    },
    quotaOf: (person) =>
      limitOf({ provider: flags, person, limit: "boxBytes" }),
    creditRoomOf: (who) =>
      Effect.provide(creditRoomOf(who, policy), workerCredit),
    mostOfAll: studioLimitOf({ provider: flags, limit: "boitesBytes" }),
    policy,
  };
};
