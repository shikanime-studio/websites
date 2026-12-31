import { appsOf } from "@shikanime-studio/sdk/caller";
import { createFileRoute } from "@tanstack/react-router";
import { ACCOUNTS_SITE, SITE } from "../../lib/config";
import { createD1Database } from "../../lib/db";
import { answerBoxPeople } from "../../lib/sharing/box-people-server";

const appOf = appsOf({
  accountsSite: ACCOUNTS_SITE,
  access: "fade-boxes",
  site: SITE,
});

/** What Boites asks in its own name: who may open the files of a project. */
export const Route = createFileRoute("/rpc/boxes")({
  server: {
    handlers: {
      POST: ({ request }) =>
        answerBoxPeople(request, { db: createD1Database(), appOf }),
    },
  },
});
