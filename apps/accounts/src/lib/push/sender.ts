import type { PushSender } from "./vapid";
import { Effect } from "effect";
import { SITE } from "../config";
import { authSecret } from "../secrets";
import { pushSender } from "./vapid";

let made: PushSender | undefined;

/** Accounts, as the push services of browsers know it. */
export const sender = (): PushSender =>
  (made ??= pushSender(Effect.runSync(authSecret), SITE));
