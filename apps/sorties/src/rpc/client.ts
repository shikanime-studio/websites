import { copies } from "@shikanime-studio/app/kept";
import { studioRpc } from "@shikanime-studio/app/rpc-client";
import { createIsomorphicFn } from "@tanstack/react-start";
import { Effect, Layer, Schema } from "effect";
import { ApiError, group, PublicProfile, SharedSortie } from "./contract";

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
export const profileCopy = (handle: string) =>
  copies.of(["getPublicProfile", handle], Schema.NullOr(PublicProfile));
export const sharedSortieCopy = (token: string) =>
  copies.of(["getSharedSortie", token], Schema.NullOr(SharedSortie));

/** For loaders. */
export const getPublicProfile = (handle: string) =>
  runKept(profileCopy(handle), (client) =>
    client("getPublicProfile", { handle }),
  );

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

/** Photo upload is multipart; RPC payloads are schema-encoded JSON, so this stays a plain route. */
export const uploadSortiePhoto = (id: string, file: File) => {
  const form = new FormData();
  form.append("file", file);
  return Effect.tryPromise({
    try: (signal) =>
      fetch(`/api/sorties/${id}/photos`, {
        method: "POST",
        body: form,
        signal,
      }).then((res) => {
        if (!res.ok) {
          throw new ApiError({ message: res.statusText });
        }
      }),
    catch: (cause) =>
      cause instanceof ApiError
        ? cause
        : new ApiError({ message: "Upload failed" }),
  });
};
