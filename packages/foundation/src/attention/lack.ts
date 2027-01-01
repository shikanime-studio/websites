import type { OffReason } from "@shikanime-studio/design";

/**
 * Whether a tool has what it needs: nothing when it does, why not and what
 * helps when it doesn't, and "unknown" until that was found out.
 */
export type Lack = OffReason | "unknown" | undefined;

/** With the words of one tool, where it has better ones. */
export const inWords = (lack: Lack, words: Partial<OffReason> = {}): Lack =>
  typeof lack === "object" ? { ...lack, ...words } : lack;
