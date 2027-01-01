import type { SendingOptions } from "./sending-server";
import { profilesIn } from "@shikanime-studio/foundation/auth/person";
import { callersOf } from "@shikanime-studio/sdk/caller";
import { Effect, Layer } from "effect";
import { mailer, sized } from "../../platform";
import { ACCOUNTS_SITE, SITE } from "../config";
import { decided } from "../decided";
import { newsroom } from "../newsroom";
import { sendingRules } from "../plan-limits";
import { emailPolicy } from "../policy";
import { authSecret } from "../secrets";
import { telemetry } from "../telemetry";
import { workerStores } from "../worker-stores";

const callerOf = callersOf({
  accountsSite: ACCOUNTS_SITE,
  access: "transfert",
  site: SITE,
});

/** What sending for another app needs. A Worker has it only during a request. */
export const sendingOptions = (): SendingOptions => ({
  ...workerStores(),
  callerOf,
  profileOf: profilesIn(ACCOUNTS_SITE),
  site: SITE,
  secret: Effect.runSync(authSecret),
  reaching: Layer.merge(mailer(), newsroom),
  ...sendingRules,
  emails: Effect.runSync(decided(emailPolicy)),
  telemetry,
  sized,
});
