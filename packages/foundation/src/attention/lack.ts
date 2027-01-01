import type { OffReason } from "@shikanime-studio/design";

/** Why something that a tool needs is missing, and what helps. */
export interface Lacking extends OffReason {
  /**
   * What only waits to be set up, such as signing in, is not wrong: the warning
   * sign says nothing of it.
   */
  kind?: "wrong" | "toSetUp";
}

/**
 * Whether a tool has what it needs: nothing when it does, and "unknown" until
 * that was found out.
 */
export type Lack = Lacking | "unknown" | undefined;

/** With the words of one tool, where it has better ones. */
export const inWords = (lack: Lack, words: Partial<Lacking> = {}): Lack =>
  typeof lack === "object" ? { ...lack, ...words } : lack;
