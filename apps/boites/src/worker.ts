import type { Schema } from "./schema";
import { callersOf } from "@shikanime-studio/app/access/caller";
import { drizzle } from "drizzle-orm/d1";
import { Effect } from "effect";
import { clean } from "./lib/clean";
import { ACCOUNTS_SITE, PAGES, SITE } from "./lib/config";
import { boitesHttp } from "./lib/server";

/** What each person with room can keep: 100 GB, as the apps count them. */
const Quota = 100 * 1024 ** 3;

const callerOf = callersOf({
  accountsSite: ACCOUNTS_SITE,
  access: "files",
  site: SITE,
});

const storeOf = ({ DB, BUCKET }: Env) => ({
  db: drizzle<Schema>(DB),
  bucket: BUCKET,
  quotaOf: () => Effect.succeed(Quota),
});

export default {
  fetch: (request, env) =>
    boitesHttp(request, { ...storeOf(env), callerOf, pages: PAGES }),
  scheduled: (_controller, env, context) => {
    context.waitUntil(
      Effect.runPromise(
        Effect.tap(clean(storeOf(env)), (erased) =>
          Effect.logInfo("Cleaned up:", erased),
        ),
      ),
    );
  },
} satisfies ExportedHandler<Env>;
