import { family } from "effect/reactivity/Atom";
import { Client } from "../rpc/client";

export const sessionAtom = Client.query("getSession", undefined);

export const flagsAtom = Client.query("getFlags", undefined);

export const sortiesAtom = Client.query("listSorties", undefined, {
  reactivityKeys: ["sorties"],
});

export const notificationsAtom = Client.query("listNotifications", undefined, {
  reactivityKeys: ["notifications"],
});

export const sortieAtom = family((id: string) =>
  Client.query(
    "getSortie",
    { id },
    {
      reactivityKeys: [{ sortie: [id] }],
    },
  ),
);

export const myProfileAtom = Client.query("getMyProfile", undefined, {
  reactivityKeys: ["myProfile"],
});

export const searchCharactersAtom = family((query: string) =>
  Client.query("searchCharacters", { query }),
);

export const planAtom = family((token: string) =>
  Client.query("getPlan", { token }, { reactivityKeys: [{ plan: [token] }] }),
);
