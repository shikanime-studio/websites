import { limitApi } from "@shikanime-studio/app/limits/api-limit";
import start from "@tanstack/react-start/server-entry";
import { env } from "cloudflare:workers";
import { SESSION_COOKIE, SITE } from "./lib/config";
import { cookieOf } from "./lib/studio-flow";
import { readSession } from "./lib/studio-session";
import { telemetry } from "./lib/telemetry";

const limitOf = (request: Request) => ({
  site: SITE,
  askers: [
    async () => {
      const cookie = cookieOf(request, SESSION_COOKIE);
      const user = await readSession(env.STUDIO_SESSION_SECRET, cookie);
      return user && `person ${user.id}`;
    },
  ],
  people: env.PEOPLE_PACE,
  addresses: env.ADDRESS_PACE,
  telemetry,
});

/** Where every request to this app comes in. */
export default {
  fetch: (request) =>
    limitApi(limitOf(request), request, () => start.fetch(request)),
} satisfies ExportedHandler<Env>;
