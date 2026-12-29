import { Effect } from "effect";

/**
 * Whose drive is connected. A drive goes by who is signed in there, which can
 * be someone else the next time, and files that wait must not go to them.
 */

const Key = "fade-drive-owner";

export const keptOwner = (): string | null => localStorage.getItem(Key);

export const keepOwner = (owner: string | null) =>
  Effect.sync(() => {
    if (owner === null) localStorage.removeItem(Key);
    else localStorage.setItem(Key, owner);
  });
