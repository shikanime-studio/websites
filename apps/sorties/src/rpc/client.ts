import * as Copies from "@shikanime-studio/sdk/copies";
import { studioRpc } from "@shikanime-studio/sdk/rpc-client";
import {
  SharedSortie,
  SortiesRpcs,
} from "@shikanime-studio/sorties-sdk/contract";
import { createIsomorphicFn } from "@tanstack/react-start";
import { Effect, Layer, Schema } from "effect";

/** Written in the app, so that its server stays out of what browsers load. */
const send = createIsomorphicFn()
  .server((): typeof fetch => async (input, init) => {
    const { handleRpc } = await import("./server");
    return handleRpc(new Request(input, init));
  })
  .client((): typeof fetch => (input, init) => fetch(input, init));

export const { call, Client, kept, runKept } = studioRpc(
  "sorties/Rpc",
  SortiesRpcs,
  send,
  Layer.empty,
);

/** What the loader below reads. */
export const sharedSortieCopy = (token: string) =>
  Copies.device.of(["getSharedSortie", token], Schema.NullOr(SharedSortie));

/** For loaders. */
export const getSharedSortie = (token: string) =>
  runKept(sharedSortieCopy(token), (client) =>
    client("getSharedSortie", { token }),
  );

/** For who types a name: fails with `NotConnected` until they allow it. */
export const findPeople = (name: string) =>
  call((client) => client("findPeople", { name }));

/** The address of someone who was found. */
export const invitePerson = (person: string) =>
  Effect.runPromiseExit(call((client) => client("invitePerson", { person })));
