import type { Caller } from "@shikanime-studio/sdk/caller";
import type { SendingOptions } from "./sending-server";
import { Mailer } from "@shikanime-studio/email";
import { callersOf } from "@shikanime-studio/sdk/caller";
import { env } from "cloudflare:workers";
import { Effect, Option, Schema } from "effect";
import { ACCOUNTS_SITE, SITE } from "../config";
import { decided } from "../decided";
import { sendingRules } from "../plan-limits";
import { emailPolicy } from "../policy";
import { authSecret } from "../secrets";
import { telemetry } from "../telemetry";
import { workerStores } from "../worker-stores";
import { Profile } from "./person";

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

/** What sending for another app needs. A Worker has it only during a request. */
export const sendingOptions = (): SendingOptions => ({
  ...workerStores(),
  callerOf,
  profileOf,
  site: SITE,
  secret: Effect.runSync(authSecret),
  mailer: Mailer.layerCloudflare(env.EMAIL),
  ...sendingRules,
  emails: Effect.runSync(decided(emailPolicy)),
  telemetry,
  sized: (body, size) => body.pipeThrough(new FixedLengthStream(size)),
});
