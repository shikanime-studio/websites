import { copies } from "@shikanime-studio/app/kept";
import { flow, Schema } from "effect";
import {
  family,
  setIdleTTL,
  swr,
  withReactivity,
} from "effect/reactivity/Atom";
import { Client, kept } from "../rpc/client";
import {
  Deliveries,
  Flags,
  Folder,
  KnownPerson,
  MyProfile,
  NotificationItem,
  Plan,
  Sortie,
  SortieDetail,
} from "../rpc/contract";
import { Convention } from "./convention/convention";

/**
 * On the screen at once when its page is opened again, from memory for a while
 * and else from the device. It is then read again behind what is shown.
 */
const revalidated = flow(
  setIdleTTL("5 minutes"),
  swr({ staleTime: "5 seconds" }),
);

export const flagsAtom = kept(copies.of(["getFlags"], Flags), (client) =>
  client("getFlags", undefined),
);

export const sortiesAtom = kept(
  copies.of(["listSorties"], Schema.Array(Sortie)),
  (client) => client("listSorties", undefined),
).pipe(withReactivity(["sorties"]), revalidated);

export const notificationsAtom = kept(
  copies.of(["listNotifications"], Schema.Array(NotificationItem)),
  (client) => client("listNotifications", undefined),
).pipe(withReactivity(["notifications"]));

export const sortieAtom = family((id: string) =>
  kept(copies.of(["getSortie", id], SortieDetail), (client) =>
    client("getSortie", { id }),
  ).pipe(withReactivity([{ sortie: [id] }]), revalidated),
);

export const myProfileAtom = kept(
  copies.of(["getMyProfile"], MyProfile),
  (client) => client("getMyProfile", undefined),
).pipe(withReactivity(["myProfile"]));

export const knownPeopleAtom = kept(
  copies.of(["listKnownPeople"], Schema.Array(KnownPerson)),
  (client) => client("listKnownPeople", undefined),
).pipe(withReactivity(["sorties"]), revalidated);

export const searchCharactersAtom = family((query: string) =>
  Client.query("searchCharacters", { query }),
);

export const planAtom = family((token: string) =>
  kept(copies.of(["getPlan", token], Plan), (client) =>
    client("getPlan", { token }),
  ).pipe(withReactivity([{ plan: [token] }]), revalidated),
);

export const deliveriesAtom = family((token: string) =>
  kept(copies.of(["listDeliveries", token], Deliveries), (client) =>
    client("listDeliveries", { token }),
  ).pipe(withReactivity([{ deliveries: [token] }]), revalidated),
);

export const folderAtom = family((token: string) =>
  kept(copies.of(["getFolder", token], Folder), (client) =>
    client("getFolder", { token }),
  ).pipe(withReactivity([{ folder: [token] }]), revalidated),
);

export const conventionAtom = family((slug: string) =>
  kept(
    copies.of(["getConvention", slug], Schema.NullOr(Convention)),
    (client) => client("getConvention", { slug }),
  ).pipe(revalidated),
);
