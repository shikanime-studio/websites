import type { Subject } from "@shikanime-studio/sdk/subjects";
import * as Copies from "@shikanime-studio/sdk/copies";
import { SubjectCardSchema } from "@shikanime-studio/sdk/subjects";
import {
  Deliveries,
  Flags,
  KnownPerson,
  Plan,
  Sortie,
} from "@shikanime-studio/sorties-sdk/contract";
import { Effect, flow, Schema } from "effect";
import {
  family,
  setIdleTTL,
  swr,
  withReactivity,
  withServerValueInitial,
} from "effect/reactivity/Atom";
import { Client, kept } from "../rpc/client";
import { PAGE_POLICY } from "./config";

/**
 * On the screen at once when its page is opened again, from memory for a while
 * and else from the device. It is then read again behind what is shown.
 *
 * The server has no copies, so a page that it drew starts in the browser without
 * one too. Starting from the copy would throw the drawn page away. That comes
 * last, because the steps before it make a new atom.
 */
const revalidated = flow(
  setIdleTTL(PAGE_POLICY.answersKeptFor),
  swr({ staleTime: PAGE_POLICY.answersNewFor }),
  withServerValueInitial,
);

export const flagsAtom = kept(Copies.device.of(["getFlags"], Flags), (client) =>
  client("getFlags", undefined),
).pipe(withServerValueInitial);

export const sortiesAtom = kept(
  Copies.device.of(["listSorties"], Schema.Array(Sortie)),
  (client) => client("listSorties", undefined),
).pipe(withReactivity(["sorties"]), revalidated);

export const knownPeopleAtom = kept(
  Copies.device.of(["listKnownPeople"], Schema.Array(KnownPerson)),
  (client) => client("listKnownPeople", undefined),
).pipe(withReactivity(["sorties"]), revalidated);

export const planAtom = family((token: string) =>
  kept(Copies.device.of(["getPlan", token], Plan), (client) =>
    client("getPlan", { token }),
  ).pipe(withReactivity([{ plan: [token] }]), revalidated),
);

/** Has the calendars read again: all of them when it is set to true. */
export const freshPlanAtom = family((token: string) =>
  Client.runtime.fn(
    (force: boolean) =>
      Effect.flatMap(Client, (client) =>
        client("refreshPlan", { token, force }),
      ),
    { reactivityKeys: [{ plan: [token] }] },
  ),
);

export const deliveriesAtom = family((token: string) =>
  kept(Copies.device.of(["listDeliveries", token], Deliveries), (client) =>
    client("listDeliveries", { token }),
  ).pipe(withReactivity([{ deliveries: [token] }]), revalidated),
);

/** The card of what a sortie is about, in the language of who reads it. */
const cardAtom = family(
  ({ app, key, language }: Subject & { language: string }) =>
    kept(
      Copies.device.of(
        ["getSubject", app, key, language],
        Schema.NullOr(SubjectCardSchema),
      ),
      (client) => client("getSubject", { app, key, language }),
    ).pipe(revalidated),
);
export const subjectAtom = ({ app, key }: Subject, language: string) =>
  cardAtom({ app, key, language });
