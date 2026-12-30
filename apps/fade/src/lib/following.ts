/**
 * Keeps a part of the address and what is on screen the same, whichever of them
 * changes. Pure, so that it can be tested for every order of events.
 */

export interface Following {
  /** What the address said last. */
  readonly address: string | undefined;
  /** What is to be written there, and is not yet. */
  readonly writing: string | undefined;
}

export const notFollowing: Following = {
  address: undefined,
  writing: undefined,
};

export interface Seen {
  /** What the address says, if that is there to show. */
  readonly address: string | undefined;
  /** What is on screen, if anything is. */
  readonly shown: string | undefined;
}

export interface Step {
  /** Its `writing` takes the place of what was waiting to be written. */
  readonly next: Following;
  /** What to show, as somebody went to another address. */
  readonly show?: string;
}

/** What to do about what is seen now. */
export function follow(
  { address: before, writing }: Following,
  { address, shown }: Seen,
): Step {
  const isMoved = address !== before && address !== writing;
  if (isMoved && address !== undefined) {
    return { next: { address, writing: undefined }, show: address };
  }
  return { next: { address, writing: shown === address ? undefined : shown } };
}
