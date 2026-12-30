import type { Caller } from "@shikanime-studio/app/access/caller";
import { callersOf } from "@shikanime-studio/app/access/caller";
import { createFileRoute } from "@tanstack/react-router";
import { env } from "cloudflare:workers";
import { Option, Schema } from "effect";
import { ACCOUNTS_SITE, SITE } from "../../../lib/config";
import { createD1Database } from "../../../lib/db";
import { sendingRules } from "../../../lib/plan-limits";
import { Profile } from "../../../lib/sending/person";
import { sendingHttp } from "../../../lib/sending/sending-server";

const callerOf = callersOf({
  accountsSite: ACCOUNTS_SITE,
  access: "transfert",
  site: SITE,
});

const readProfile = Schema.decodeUnknownOption(Profile);

async function profileOf({ token }: Caller) {
  const answer = await fetch(`${ACCOUNTS_SITE}/api/auth/oauth2/userinfo`, {
    headers: { authorization: `Bearer ${token}` },
  });
  if (!answer.ok) return null;
  return Option.getOrNull(readProfile(await answer.json()));
}

const answer = ({ request }: { request: Request }): Promise<Response> =>
  sendingHttp(request, {
    db: createD1Database(),
    bucket: env.BUCKET,
    callerOf,
    profileOf,
    ...sendingRules,
    sized: (body, size) => body.pipeThrough(new FixedLengthStream(size)),
  });

/** What the other apps of the studio ask, for someone who allowed them to. */
export const Route = createFileRoute("/api/sending/$")({
  server: { handlers: { POST: answer, PUT: answer, DELETE: answer } },
});
