import type { Unsubscribing } from "./unsubscribe-link";
import { env } from "cloudflare:workers";
import { unsubscribeLinks } from "./unsubscribe-link";

let made: Unsubscribing | undefined;

export const unsubscribing = (): Unsubscribing =>
  (made ??= unsubscribeLinks(env.BETTER_AUTH_SECRET));
