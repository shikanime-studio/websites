import { Effect } from "effect";

/**
 * Whose drive is connected. A drive goes by who is signed in there, which can
 * be someone else the next time, and files that wait must not go to them.
 */

const keyOf = (drive: string) => `fade-drive-owner-${drive}`;

export const keptOwner = (drive: string): string | null =>
  localStorage.getItem(keyOf(drive));

export const keepOwner = (drive: string, owner: string | null) =>
  Effect.sync(() => {
    if (owner === null) localStorage.removeItem(keyOf(drive));
    else localStorage.setItem(keyOf(drive), owner);
  });
