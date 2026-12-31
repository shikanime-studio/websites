import type { Store } from "./store";
import { limitOf } from "@shikanime-studio/flags/server";
import { env } from "cloudflare:workers";
import { Effect } from "effect";
import { hasGoogle } from "./auth";
import { creditRoomOf } from "./credit/credit-room";
import { workerCredit } from "./credit/worker-credit";
import { createD1Database } from "./db";
import { googleOf } from "./google/google-of";
import { r2Storage } from "./r2-storage";
import { studioRoom } from "./studio-room";

/** Where this Worker keeps everything. */
export const workerStore = (): Store => ({
  db: createD1Database(),
  storages: {
    studio: r2Storage(env.BUCKET),
    google: hasGoogle() ? "offered" : "unavailable",
    // Google is the only one yet.
    ownOf: (person) => googleOf({ db: createD1Database() }, person),
  },
  quotaOf: (person) =>
    limitOf({ binding: env.FLAGS, person, limit: "boxBytes" }),
  creditRoomOf: (person) => Effect.provide(creditRoomOf(person), workerCredit),
  mostOfAll: studioRoom(env.STUDIO_ROOM_BYTES),
});
