import * as SortieLinks from "@shikanime-studio/links-sdk/sorties";
import { createFileRoute } from "@tanstack/react-router";
import { createAuth, identity } from "../../lib/auth";
import { LINKS_SITE } from "../../lib/config";
import { answerStudio } from "../../lib/studio/studio-server";
import { openDatabase } from "../../platform";
import { accounts } from "../../schema";

const links = SortieLinks.layer({ site: LINKS_SITE });

/** What the pages of Sorties ask about the apps around it. */
export const Route = createFileRoute("/rpc/studio")({
  server: {
    handlers: {
      POST: ({ request }) =>
        answerStudio(request, {
          auth: createAuth,
          db: openDatabase,
          accounts,
          identity: identity.layer,
          links,
        }),
    },
  },
});
