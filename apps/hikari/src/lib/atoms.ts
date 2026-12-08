import { family } from "effect/reactivity/Atom";
import { Client } from "../rpc/client";

export const sessionAtom = Client.query("getSession", undefined);

export const flagsAtom = Client.query("getFlags", undefined);

export const commissionsAtom = Client.query("listCommissions", undefined, {
  reactivityKeys: ["commissions"],
});

export const notificationsAtom = Client.query("listNotifications", undefined, {
  reactivityKeys: ["notifications"],
});

export const commissionAtom = family((id: string) =>
  Client.query(
    "getCommission",
    { id },
    {
      reactivityKeys: [{ commission: [id] }],
    },
  ),
);

export const myProfileAtom = Client.query("getMyProfile", undefined, {
  reactivityKeys: ["myProfile"],
});

export const searchCharactersAtom = family((query: string) =>
  Client.query("searchCharacters", { query }),
);
