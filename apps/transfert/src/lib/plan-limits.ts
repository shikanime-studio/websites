import type { LimitName } from "@shikanime-studio/flags/plans";
import type { SendingRules } from "./transfer-store";
import { flagshipProvider } from "@shikanime-studio/flags/cloudflare";
import { isTooFast } from "@shikanime-studio/flags/pace";
import { limitOf, studioLimitOf } from "@shikanime-studio/flags/server";
import { accountsIdsOf } from "@shikanime-studio/foundation/news/teller";
import { env } from "cloudflare:workers";
import { Effect } from "effect";
import { accounts } from "../schema";
import { attempt } from "./attempt";
import { createD1Database } from "./db";

/** What the plan of someone allows, by their id in this app. */
export const limitFor = (userId: string, limit: LimitName) =>
  Effect.flatMap(
    attempt(() => accountsIdsOf(createD1Database(), accounts, [userId])),
    ([person = null]) =>
      limitOf({ provider: flagshipProvider(env.FLAGS), person, limit }),
  );

export const sendingRules: SendingRules = {
  mostOfAll: Effect.suspend(() =>
    studioLimitOf({
      provider: flagshipProvider(env.FLAGS),
      limit: "transfertBytes",
    }),
  ),
  mostFor: (userId) => limitFor(userId, "transferBytes"),
  isTooFast: (userId) => isTooFast(env.SENDING_PACE, userId),
};

/** Whether someone tried so many passwords of a link that they have to wait. */
export const isGuessing = (transfer: string, address = "") =>
  isTooFast(env.PASSWORD_PACE, `${transfer} ${address}`);
