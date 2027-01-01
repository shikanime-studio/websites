/**
 * Keeps a part of the address and what is on screen the same, whichever of them
 * changes. Pure, so that it can be tested for every order of events.
 */

export interface Following {
  /** What the address said last. */
  readonly address: string | undefined;
  /** What is to be written there, and is not yet. */
  readonly writing: string | undefined;
  /** What was written there, and is not seen there yet, the oldest first. */
  readonly written: readonly string[];
}

export const notFollowing: Following = {
  address: undefined,
  writing: undefined,
  written: [],
};

/** Something was written in the address, which is seen there a moment later. */
export const wrote = (following: Following, writing: string): Following => ({
  ...following,
  written: [...following.written, writing],
});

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
export function follow(before: Following, { address, shown }: Seen): Step {
  const isMoved = address !== before.address;
  const at = address === undefined ? -1 : before.written.indexOf(address);
  const isOwn = at >= 0 || address === before.writing;
  if (isMoved && !isOwn && address !== undefined) {
    return { next: { ...notFollowing, address }, show: address };
  }
  const written = isMoved ? before.written.slice(at + 1) : before.written;
  const writing = shown === address ? undefined : shown;
  return { next: { address, writing, written } };
}
