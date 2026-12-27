import { createFileRoute } from "@tanstack/react-router";
import { env } from "cloudflare:workers";
import { createAuth } from "../../../lib/auth";
import { FADE_SITE, SITE } from "../../../lib/config";
import { createD1Database } from "../../../lib/db";
import { driveHttp } from "../../../lib/drive/drive-server";

function answer({ request }: { request: Request }): Promise<Response> {
  const db = createD1Database();
  return driveHttp(request, {
    db,
    bucket: env.BUCKET,
    owners: env.DRIVE_OWNERS,
    origins: [SITE, FADE_SITE],
    // More than `identity` says: a drive needs an address that was checked.
    whoIs: async (headers) =>
      (await createAuth().api.getSession({ headers }))?.user ?? null,
  });
}

/** The files of the studio's drive, for this site and for Fade. */
export const Route = createFileRoute("/api/drive/$")({
  server: {
    handlers: {
      GET: answer,
      POST: answer,
      PUT: answer,
      DELETE: answer,
      OPTIONS: answer,
    },
  },
});
