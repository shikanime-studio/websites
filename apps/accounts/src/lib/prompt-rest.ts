import type { PagePolicy } from "./policy";
import { Duration } from "effect";

/**
 * Closing the prompt closes it in every app, as all of them show the one of
 * Accounts.
 */
const key = "one-tap-closed-at";

type Kept = Pick<Storage, "getItem" | "setItem">;

export function restPrompt(storage: Kept, now: number): void {
  storage.setItem(key, String(now));
}

/** Whether it was closed a short while ago. */
export function isPromptResting(
  storage: Kept,
  { now, promptRestsFor }: { now: number } & Pick<PagePolicy, "promptRestsFor">,
): boolean {
  const closedAt = storage.getItem(key);
  if (closedAt === null) return false;
  const since = now - Number(closedAt);
  return since >= 0 && since < Duration.toMillis(promptRestsFor);
}
