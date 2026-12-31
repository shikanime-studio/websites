import type { LimitName } from "@shikanime-studio/flags/plans";
import type { SendingRules } from "./transfer-store";
import { isTooFast } from "@shikanime-studio/flags/pace";
import { limitOf, studioLimitOf } from "@shikanime-studio/flags/server";
import { accountsIdsOf } from "@shikanime-studio/foundation/news/teller";
import { Effect } from "effect";
import { openDatabase, paces, flags as provider } from "../platform";
import { accounts } from "../schema";
import { attempt } from "./attempt";

/** What the plan of someone allows, by their id in this app. */
export const limitFor = (userId: string, limit: LimitName) =>
  Effect.flatMap(
    attempt(() => accountsIdsOf(openDatabase(), accounts, [userId])),
    ([person = null]) => limitOf({ provider, person, limit }),
  );

export const sendingRules: SendingRules = {
  mostOfAll: Effect.suspend(() =>
    studioLimitOf({ provider, limit: "transfertBytes" }),
  ),
  mostFor: (userId) => limitFor(userId, "transferBytes"),
  isTooFast: (userId) => isTooFast(paces.sending, userId),
};

/** Whether someone tried so many passwords of a link that they have to wait. */
export const isGuessing = (transfer: string, address: string) =>
  isTooFast(paces.passwords, `${transfer} ${address}`);
