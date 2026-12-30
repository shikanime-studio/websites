import * as Copies from "@shikanime-studio/app/copies";
import { flow, Schema } from "effect";
import {
  family,
  refreshOnWindowFocus,
  setIdleTTL,
  swr,
  withReactivity,
  withServerValueInitial,
} from "effect/reactivity/Atom";
import { Client, kept } from "../rpc/client";
import {
  Deliveries,
  Flags,
  Folder,
  KnownPerson,
  MyProfile,
  Plan,
  Sortie,
  SortieDetail,
} from "../rpc/contract";
import { Convention } from "./convention/convention";

/**
 * On the screen at once when its page is opened again, from memory for a while
 * and else from the device. It is then read again behind what is shown.
 *
 * The server has no copies, so a page that it drew starts in the browser without
 * one too. Starting from the copy would throw the drawn page away. That comes
 * last, because the steps before it make a new atom.
 */
const revalidated = flow(
  setIdleTTL("5 minutes"),
  swr({ staleTime: "5 seconds" }),
  withServerValueInitial,
);

export const flagsAtom = kept(Copies.device.of(["getFlags"], Flags), (client) =>
  client("getFlags", undefined),
).pipe(withServerValueInitial);

export const sortiesAtom = kept(
  Copies.device.of(["listSorties"], Schema.Array(Sortie)),
  (client) => client("listSorties", undefined),
).pipe(withReactivity(["sorties"]), revalidated);

export const sortieAtom = family((id: string) =>
  kept(Copies.device.of(["getSortie", id], SortieDetail), (client) =>
    client("getSortie", { id }),
  ).pipe(withReactivity([{ sortie: [id] }]), revalidated),
);

export const myProfileAtom = kept(
  Copies.device.of(["getMyProfile"], MyProfile),
  (client) => client("getMyProfile", undefined),
).pipe(
  withReactivity(["myProfile"]),
  // They come back from Accounts, where they chose their handle.
  refreshOnWindowFocus,
  withServerValueInitial,
);

export const knownPeopleAtom = kept(
  Copies.device.of(["listKnownPeople"], Schema.Array(KnownPerson)),
  (client) => client("listKnownPeople", undefined),
).pipe(withReactivity(["sorties"]), revalidated);

export const searchCharactersAtom = family((query: string) =>
  Client.query("searchCharacters", { query }),
);

export const planAtom = family((token: string) =>
  kept(Copies.device.of(["getPlan", token], Plan), (client) =>
    client("getPlan", { token }),
  ).pipe(withReactivity([{ plan: [token] }]), revalidated),
);

export const deliveriesAtom = family((token: string) =>
  kept(Copies.device.of(["listDeliveries", token], Deliveries), (client) =>
    client("listDeliveries", { token }),
  ).pipe(withReactivity([{ deliveries: [token] }]), revalidated),
);

export const folderAtom = family((token: string) =>
  kept(Copies.device.of(["getFolder", token], Folder), (client) =>
    client("getFolder", { token }),
  ).pipe(withReactivity([{ folder: [token] }]), revalidated),
);

export const conventionAtom = family((slug: string) =>
  kept(
    Copies.device.of(["getConvention", slug], Schema.NullOr(Convention)),
    (client) => client("getConvention", { slug }),
  ).pipe(revalidated),
);
