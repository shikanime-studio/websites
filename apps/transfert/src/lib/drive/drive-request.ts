import type { Known } from "../projects/project-folders";
import type { Hosting } from "./drive-host";
import { accessProviderOf } from "@shikanime-studio/sdk/scopes";
import { Unavailable } from "@shikanime-studio/vfs";
import { makeGoogleContents } from "@shikanime-studio/vfs/google";
import { env } from "cloudflare:workers";
import { and, desc, eq } from "drizzle-orm";
import { Effect } from "effect";
import { accounts } from "../../schema";
import { createAuth, hasGoogle } from "../auth";
import { FADE_SITE, GOOGLE_API, SITE, SORTIES_SITE } from "../config";
import { createD1Database } from "../db";
import { limitFor, sendingRules } from "../plan-limits";
import { projectsFrom } from "../projects/fade-projects";
import { driveOwners } from "../secrets";
import { telemetry } from "../telemetry";
import { GoogleProvider } from "./drive-host";
import { driveHttp } from "./drive-server";

const kept = new Map<string, Known>();

/** Better Auth renews it when it is old, and throws when it was taken back. */
async function tokenOf(
  providerId: string,
  userId: string,
): Promise<string | null> {
  const [permission] = await createD1Database()
    .select({ id: accounts.id })
    .from(accounts)
    .where(
      and(eq(accounts.providerId, providerId), eq(accounts.userId, userId)),
    )
    // Who connected another account of Google means that one from then on.
    .orderBy(desc(accounts.updatedAt))
    .limit(1);
  if (!permission) return null;
  return createAuth()
    .api.getAccessToken({ body: { accountId: permission.id, userId } })
    .then(
      ({ accessToken }) => accessToken,
      () => null,
    );
}

/** The Google Drive of someone who connected one. */
const googleOf = (userId: string) =>
  makeGoogleContents({
    url: GOOGLE_API,
    token: Effect.tryPromise(() => tokenOf(GoogleProvider, userId)).pipe(
      Effect.catch((cause) =>
        Effect.as(Effect.logWarning("Google gave no permission", cause), null),
      ),
      Effect.flatMap((token) =>
        token === null
          ? new Unavailable({ message: "Google Drive gave no permission." })
          : Effect.succeed(token),
      ),
    ),
  });

/** Where people keep their files, and how many. */
export const hosting = (): Hosting => ({
  owners: Effect.runSync(driveOwners),
  quota: (userId) => limitFor(userId, "driveBytes"),
  mostOfAll: sendingRules.mostOfAll,
  google: hasGoogle() ? googleOf : undefined,
});

/** One request to the drive or to a project, with what this app runs on. */
function answer({ request }: { request: Request }): Promise<Response> {
  return driveHttp(request, {
    db: createD1Database(),
    bucket: env.BUCKET,
    ...hosting(),
    ...sendingRules,
    origins: [SITE, FADE_SITE],
    projectOrigins: [SORTIES_SITE],
    // More than `identity` says: a drive needs an address that was checked.
    whoIs: async (headers) =>
      (await createAuth().api.getSession({ headers }))?.user ?? null,
    projectsOf: projectsFrom({
      fadeSite: FADE_SITE,
      tokenOf: (userId) => tokenOf(accessProviderOf("fade-projects"), userId),
      kept,
    }),
    telemetry,
  });
}

export const driveHandlers = {
  GET: answer,
  POST: answer,
  PUT: answer,
  DELETE: answer,
  OPTIONS: answer,
};
