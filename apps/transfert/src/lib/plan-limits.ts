import type { LimitName } from "@shikanime-studio/flags/plans";
import type { SendingRules } from "./transfer-store";
import { isTooFast } from "@shikanime-studio/flags/pace";
import { limitOf, studioLimitOf } from "@shikanime-studio/flags/server";
import { accountsIdsOf } from "@shikanime-studio/foundation/news/teller";
import { env } from "cloudflare:workers";
import { Effect } from "effect";
import { accounts } from "../schema";
import { createD1Database } from "./db";
import { attempt } from "./drive/attempt";

/** What the plan of someone allows, by their id in this app. */
export const limitFor = (userId: string, limit: LimitName) =>
  Effect.flatMap(
    attempt(() => accountsIdsOf(createD1Database(), accounts, [userId])),
    ([person = null]) => limitOf({ binding: env.FLAGS, person, limit }),
  );

export const sendingRules: SendingRules = {
  mostOfAll: Effect.suspend(() =>
    studioLimitOf({ binding: env.FLAGS, limit: "transfertBytes" }),
  ),
  mostFor: (userId) => limitFor(userId, "transferBytes"),
  isTooFast: (userId) => isTooFast(env.SENDING_PACE, userId),
};

/** Whether someone tried so many passwords of a link that they have to wait. */
export const isGuessing = (transfer: string, address = "") =>
  isTooFast(env.PASSWORD_PACE, `${transfer} ${address}`);
