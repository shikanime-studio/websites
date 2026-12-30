import type { Subject } from "@shikanime-studio/app/access/subjects";
import { SubjectCardSchema } from "@shikanime-studio/app/access/subjects";
import { copies } from "@shikanime-studio/app/kept";
import { flow, Schema } from "effect";
import {
  family,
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

export const flagsAtom = kept(copies.of(["getFlags"], Flags), (client) =>
  client("getFlags", undefined),
).pipe(withServerValueInitial);

export const sortiesAtom = kept(
  copies.of(["listSorties"], Schema.Array(Sortie)),
  (client) => client("listSorties", undefined),
).pipe(withReactivity(["sorties"]), revalidated);

export const sortieAtom = family((id: string) =>
  kept(copies.of(["getSortie", id], SortieDetail), (client) =>
    client("getSortie", { id }),
  ).pipe(withReactivity([{ sortie: [id] }]), revalidated),
);

export const myProfileAtom = kept(
  copies.of(["getMyProfile"], MyProfile),
  (client) => client("getMyProfile", undefined),
).pipe(withReactivity(["myProfile"]), withServerValueInitial);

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

/** The card of what a sortie is about, in the language of who reads it. */
const cardAtom = family(
  ({ app, key, language }: Subject & { language: string }) =>
    kept(
      copies.of(
        ["getSubject", app, key, language],
        Schema.NullOr(SubjectCardSchema),
      ),
      (client) => client("getSubject", { app, key, language }),
    ).pipe(revalidated),
);
export const subjectAtom = ({ app, key }: Subject, language: string) =>
  cardAtom({ app, key, language });
