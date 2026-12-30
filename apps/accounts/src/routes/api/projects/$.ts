import type { Access } from "@shikanime-studio/app/access/scopes";
import { callersOf } from "@shikanime-studio/app/access/caller";
import { createFileRoute } from "@tanstack/react-router";
import { createAuth } from "../../../lib/auth";
import { SITE } from "../../../lib/config";
import { createD1Database } from "../../../lib/db";
import { projectsHttp } from "../../../lib/projects/projects-server";
import { telemetry } from "../../../lib/telemetry";

const callerWith = (access: Access) =>
  callersOf({
    accountsSite: SITE,
    access,
    site: SITE,
    // A deployed Worker can't reach itself through its own address.
    keys: () => createAuth().api.getJwks(),
  });

const callers = {
  read: callerWith("projects"),
  make: callerWith("project-making"),
};

const answer = ({ request }: { request: Request }): Promise<Response> =>
  projectsHttp(request, {
    db: createD1Database(),
    auth: createAuth(),
    callers,
    telemetry,
  });

/** What the other apps of the studio ask, for someone who allowed them to. */
export const Route = createFileRoute("/api/projects/$")({
  server: {
    handlers: {
      GET: answer,
      POST: answer,
      PATCH: answer,
      PUT: answer,
      DELETE: answer,
    },
  },
});
