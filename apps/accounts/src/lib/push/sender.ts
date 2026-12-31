import type { PushSender } from "./vapid";
import { Effect } from "effect";
import { SITE } from "../config";
import { decided } from "../decided";
import { pushPolicy } from "../policy";
import { authSecret } from "../secrets";
import { pushSender } from "./vapid";

let made: PushSender | undefined;

/** Accounts, as the push services of browsers know it. */
export const sender = (): PushSender =>
  (made ??= pushSender(Effect.runSync(authSecret), {
    site: SITE,
    ...Effect.runSync(decided(pushPolicy)),
  }));
