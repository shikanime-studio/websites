import type { Schema } from "./schema";
import { callersOf } from "@shikanime-studio/app/access/caller";
import { limitApi } from "@shikanime-studio/app/limits/api-limit";
import { byToken } from "@shikanime-studio/app/limits/askers";
import { limitOf } from "@shikanime-studio/flags/server";
import { drizzle } from "drizzle-orm/d1";
import { Effect, ErrorReporter } from "effect";
import { clean } from "./lib/clean";
import { ACCOUNTS_SITE, PAGES, SITE } from "./lib/config";
import { r2Storage } from "./lib/r2-storage";
import { boitesHttp } from "./lib/server";
import { studioRoom } from "./lib/studio-room";
import { telemetry } from "./lib/telemetry";

const callerOf = callersOf({
  accountsSite: ACCOUNTS_SITE,
  access: "files",
  site: SITE,
});

const askers = [byToken({ accountsSite: ACCOUNTS_SITE, site: SITE })];

const storeOf = ({ DB, BUCKET, FLAGS, STUDIO_ROOM_BYTES }: Env) => ({
  db: drizzle<Schema>(DB),
  storage: r2Storage(BUCKET),
  quotaOf: (person: string) =>
    limitOf({ binding: FLAGS, person, limit: "boxBytes" }),
  mostOfAll: studioRoom(STUDIO_ROOM_BYTES),
});

export default {
  fetch: (request, env) =>
    limitApi(
      {
        site: SITE,
        askers,
        people: env.PEOPLE_PACE,
        addresses: env.ADDRESS_PACE,
        telemetry,
      },
      request,
      () =>
        boitesHttp(request, {
          ...storeOf(env),
          callerOf,
          pages: PAGES,
          telemetry,
        }),
    ),
  scheduled: (_controller, env, context) => {
    context.waitUntil(
      Effect.runPromise(
        Effect.tap(clean(storeOf(env)), (erased) =>
          Effect.logInfo("Cleaned up:", erased),
        ).pipe(
          Effect.tapCause(ErrorReporter.report),
          Effect.provide(telemetry),
        ),
      ),
    );
  },
} satisfies ExportedHandler<Env>;
