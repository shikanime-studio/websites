import * as Copies from "@shikanime-studio/app/copies";
import { studioRpc } from "@shikanime-studio/app/rpc-client";
import { createIsomorphicFn } from "@tanstack/react-start";
import { Effect, Layer, Schema } from "effect";
import { group, PublicProfile, SharedSortie } from "./contract";

/** Written in the app, so that its server stays out of what browsers load. */
const send = createIsomorphicFn()
  .server((): typeof fetch => async (input, init) => {
    const { handleRpc } = await import("./server");
    return handleRpc(new Request(input, init));
  })
  .client((): typeof fetch => (input, init) => fetch(input, init));

export const { Client, kept, run, runKept } = studioRpc(
  "sorties/Rpc",
  group,
  send,
  Layer.empty,
);

/** What the loaders below read. */
export const profileCopy = (slug: string) =>
  Copies.device.of(["getPublicProfile", slug], Schema.NullOr(PublicProfile));
export const sharedSortieCopy = (token: string) =>
  Copies.device.of(["getSharedSortie", token], Schema.NullOr(SharedSortie));

/** For loaders. */
export const getPublicProfile = (slug: string) =>
  runKept(profileCopy(slug), (client) => client("getPublicProfile", { slug }));

export const getSharedSortie = (token: string) =>
  runKept(sharedSortieCopy(token), (client) =>
    client("getSharedSortie", { token }),
  );

/** For who types a name: fails with `NotConnected` until they allow it. */
export const findPeople = (name: string) =>
  run((client) => Effect.result(client("findPeople", { name })));

/** The address of someone who was found. */
export const invitePerson = (person: string) =>
  run((client) => Effect.result(client("invitePerson", { person })));
