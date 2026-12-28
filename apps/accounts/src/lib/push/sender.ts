import type { PushSender } from "./vapid";
import { env } from "cloudflare:workers";
import { SITE } from "../config";
import { pushSender } from "./vapid";

let made: PushSender | undefined;

/** Accounts, as the push services of browsers know it. */
export const sender = (): PushSender =>
  (made ??= pushSender(env.BETTER_AUTH_SECRET, SITE));
