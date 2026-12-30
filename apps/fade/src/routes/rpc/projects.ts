import type { Access } from "@shikanime-studio/app/access/scopes";
import { callersOf } from "@shikanime-studio/app/access/caller";
import { createFileRoute } from "@tanstack/react-router";
import { ACCOUNTS_SITE, SITE } from "../../lib/config";
import { createD1Database } from "../../lib/db";
import { profileOf } from "../../lib/sharing/profile";
import { answerProjects } from "../../lib/sharing/projects-server";

const callerWith = (access: Access) =>
  callersOf({ accountsSite: ACCOUNTS_SITE, access, site: SITE });

const callers = {
  read: callerWith("fade-projects"),
  make: callerWith("fade-project-making"),
};

/** What the other apps of the studio ask, for someone who allowed them to. */
export const Route = createFileRoute("/rpc/projects")({
  server: {
    handlers: {
      POST: ({ request }) =>
        answerProjects(request, {
          ...{ db: createD1Database(), callers, profileOf },
        }),
    },
  },
});
