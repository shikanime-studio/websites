import type { BoitesOptions } from "./lib/server";
import type { Schema } from "./schema";
import { limitOf } from "@shikanime-studio/flags/server";
import { limitApi } from "@shikanime-studio/foundation/limits/api-limit";
import { byToken } from "@shikanime-studio/foundation/limits/askers";
import { appsOf, callersOf } from "@shikanime-studio/sdk/caller";
import { drizzle } from "drizzle-orm/d1";
import { Effect, ErrorReporter } from "effect";
import { clean } from "./lib/clean";
import { ACCOUNTS_SITE, PAGES, SITE } from "./lib/config";
import { r2Storage } from "./lib/r2-storage";
import { boitesHttp } from "./lib/server";
import { studioRoom } from "./lib/studio-room";
import { telemetry } from "./lib/telemetry";

const asked = { accountsSite: ACCOUNTS_SITE, site: SITE };
const personOf = callersOf({ ...asked, access: "files" });
const appOf = appsOf({ ...asked, access: "boxes" });

const callerOf: BoitesOptions["callerOf"] = async (headers) => {
  const caller = await personOf(headers);
  if (caller) return { app: caller.app, person: caller.subject };
  const app = await appOf(headers);
  return app === null ? null : { app, person: null };
};

const askers = [byToken(asked)];

const storeOf = ({ DB, BUCKET, FLAGS, STUDIO_ROOM_BYTES }: Env) => ({
  db: drizzle<Schema>(DB),
  // Nobody can bring theirs yet: it takes a page to sign in at Google.
  storages: { studio: r2Storage(BUCKET), ownOf: () => Effect.succeed(null) },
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
