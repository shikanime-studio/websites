import type { Store } from "./store";
import { limitOf } from "@shikanime-studio/flags/server";
import { env } from "cloudflare:workers";
import { Effect } from "effect";
import { createD1Database } from "./db";
import { r2Storage } from "./r2-storage";
import { studioRoom } from "./studio-room";

/** Where this Worker keeps everything. */
export const workerStore = (): Store => ({
  db: createD1Database(),
  // Nobody can bring theirs yet: the settings have no way to connect one.
  storages: {
    studio: r2Storage(env.BUCKET),
    ownOf: () => Effect.succeed(null),
  },
  quotaOf: (person) =>
    limitOf({ binding: env.FLAGS, person, limit: "boxBytes" }),
  mostOfAll: studioRoom(env.STUDIO_ROOM_BYTES),
});
