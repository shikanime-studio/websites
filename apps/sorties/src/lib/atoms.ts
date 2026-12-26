import { family, swr } from "effect/reactivity/Atom";
import { Client } from "../rpc/client";

/**
 * Kept for a while after its page is left, so that coming back shows it at
 * once. It is then read again behind what is on the screen.
 */
const KEPT = { timeToLive: "5 minutes" } as const;
const revalidated = swr({ staleTime: "5 seconds" });

export const sessionAtom = Client.query("getSession", undefined);

export const flagsAtom = Client.query("getFlags", undefined);

export const sortiesAtom = revalidated(
  Client.query("listSorties", undefined, {
    ...KEPT,
    reactivityKeys: ["sorties"],
  }),
);

export const notificationsAtom = Client.query("listNotifications", undefined, {
  reactivityKeys: ["notifications"],
});

export const sortieAtom = family((id: string) =>
  revalidated(
    Client.query(
      "getSortie",
      { id },
      { ...KEPT, reactivityKeys: [{ sortie: [id] }] },
    ),
  ),
);

export const myProfileAtom = Client.query("getMyProfile", undefined, {
  reactivityKeys: ["myProfile"],
});

export const searchCharactersAtom = family((query: string) =>
  Client.query("searchCharacters", { query }),
);

export const planAtom = family((token: string) =>
  revalidated(
    Client.query(
      "getPlan",
      { token },
      { ...KEPT, reactivityKeys: [{ plan: [token] }] },
    ),
  ),
);
