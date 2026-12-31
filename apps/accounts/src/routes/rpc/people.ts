import { callersOf } from "@shikanime-studio/sdk/caller";
import { createFileRoute } from "@tanstack/react-router";
import { Effect } from "effect";
import { createAuth } from "../../lib/auth";
import { SITE } from "../../lib/config";
import { createD1Database } from "../../lib/db";
import { decided } from "../../lib/decided";
import { answerPeople } from "../../lib/people/people-server";
import { peoplePolicy } from "../../lib/policy";
import { telemetry } from "../../lib/telemetry";

const caller = callersOf({
  accountsSite: SITE,
  access: "people",
  site: SITE,
  // A deployed Worker can't reach itself through its own address.
  keys: () => createAuth().api.getJwks(),
});

/** What the other apps of the studio ask, for someone who allowed them to. */
export const Route = createFileRoute("/rpc/people")({
  server: {
    handlers: {
      POST: ({ request }) =>
        answerPeople(request, {
          db: createD1Database(),
          caller,
          telemetry,
          ...Effect.runSync(decided(peoplePolicy)),
        }),
    },
  },
});
