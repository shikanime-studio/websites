import { callersOf } from "@shikanime-studio/app/access/caller";
import { createFileRoute } from "@tanstack/react-router";
import { createAuth } from "../../../lib/auth";
import { SITE } from "../../../lib/config";
import { createD1Database } from "../../../lib/db";
import { peopleHttp } from "../../../lib/people/people-server";

const caller = callersOf({
  accountsSite: SITE,
  access: "people",
  site: SITE,
  // A deployed Worker can't reach itself through its own address.
  keys: () => createAuth().api.getJwks(),
});

/** What the other apps of the studio ask, for someone who allowed them to. */
export const Route = createFileRoute("/api/people/$")({
  server: {
    handlers: {
      GET: ({ request }) =>
        peopleHttp(request, { db: createD1Database(), caller }),
    },
  },
});
