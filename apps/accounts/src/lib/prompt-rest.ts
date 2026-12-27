/**
 * Closing the prompt closes it in every app, as all of them show the one of
 * Accounts.
 */
const key = "one-tap-closed-at";
const rest = 7 * 24 * 60 * 60 * 1000;

type Kept = Pick<Storage, "getItem" | "setItem">;

export function restPrompt(storage: Kept, now: number): void {
  storage.setItem(key, String(now));
}

/** Whether it was closed in the last seven days. */
export function isPromptResting(storage: Kept, now: number): boolean {
  const closedAt = storage.getItem(key);
  if (closedAt === null) return false;
  const since = now - Number(closedAt);
  return since >= 0 && since < rest;
}
