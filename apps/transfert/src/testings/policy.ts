import { Settings } from "@shikanime-studio/std";
import { Effect } from "effect";
import {
  emailPolicy,
  letGoPolicy,
  requestPolicy,
  zipPolicy,
} from "../lib/policy";

/** What Transfert decides when it is told nothing. */
const told = Settings.decided({});
export const usualEmails = Effect.runSync(told(emailPolicy));
export const usualLetGo = Effect.runSync(told(letGoPolicy));
export const usualRequests = Effect.runSync(told(requestPolicy));
export const usualZips = Effect.runSync(told(zipPolicy));
