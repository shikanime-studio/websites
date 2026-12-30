import type { Unsubscribing } from "./unsubscribe-link";
import { Effect } from "effect";
import { authSecret } from "../secrets";
import { unsubscribeLinks } from "./unsubscribe-link";

let made: Unsubscribing | undefined;

export const unsubscribing = (): Unsubscribing =>
  (made ??= unsubscribeLinks(Effect.runSync(authSecret)));
