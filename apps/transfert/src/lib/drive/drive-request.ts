import type { Known } from "../projects/project-folders";
import { accessProviderOf } from "@shikanime-studio/app/access/scopes";
import { env } from "cloudflare:workers";
import { and, eq } from "drizzle-orm";
import { accounts } from "../../schema";
import { createAuth } from "../auth";
import { ACCOUNTS_SITE, FADE_SITE, SITE, SORTIES_SITE } from "../config";
import { createD1Database } from "../db";
import { projectsFrom } from "../projects/accounts-projects";
import { driveHttp } from "./drive-server";

const kept = new Map<string, Known>();

/** Better Auth renews it when it is old, and throws when it was taken back. */
async function tokenOf(userId: string): Promise<string | null> {
  const [permission] = await createD1Database()
    .select({ id: accounts.id })
    .from(accounts)
    .where(
      and(
        eq(accounts.providerId, accessProviderOf("projects")),
        eq(accounts.userId, userId),
      ),
    )
    .limit(1);
  if (!permission) return null;
  return createAuth()
    .api.getAccessToken({ body: { accountId: permission.id, userId } })
    .then(
      ({ accessToken }) => accessToken,
      () => null,
    );
}

/** One request to the drive or to a project, with what this app runs on. */
function answer({ request }: { request: Request }): Promise<Response> {
  return driveHttp(request, {
    db: createD1Database(),
    bucket: env.BUCKET,
    owners: env.DRIVE_OWNERS,
    origins: [SITE, FADE_SITE],
    projectOrigins: [SORTIES_SITE],
    // More than `identity` says: a drive needs an address that was checked.
    whoIs: async (headers) =>
      (await createAuth().api.getSession({ headers }))?.user ?? null,
    projectsOf: projectsFrom({ accountsSite: ACCOUNTS_SITE, tokenOf, kept }),
  });
}

export const driveHandlers = {
  GET: answer,
  POST: answer,
  PUT: answer,
  DELETE: answer,
  OPTIONS: answer,
};
