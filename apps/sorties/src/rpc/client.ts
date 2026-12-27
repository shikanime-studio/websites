import { studioRpc } from "@shikanime-studio/app/rpc-client";
import { createIsomorphicFn } from "@tanstack/react-start";
import { Effect, Layer } from "effect";
import { ApiError, group } from "./contract";

/** Written in the app, so that its server stays out of what browsers load. */
const send = createIsomorphicFn()
  .server((): typeof fetch => async (input, init) => {
    const { handleRpc } = await import("./server");
    return handleRpc(new Request(input, init));
  })
  .client((): typeof fetch => (input, init) => fetch(input, init));

export const { Client, run } = studioRpc(
  "sorties/Rpc",
  group,
  send,
  Layer.empty,
);

/** For loaders. */
export const getPublicProfile = (slug: string) =>
  run((client) => client("getPublicProfile", { slug }));

export const getSharedSortie = (token: string) =>
  run((client) => client("getSharedSortie", { token }));

/** Photo upload is multipart; RPC payloads are schema-encoded JSON, so this stays a plain route. */
export const uploadSortiePhoto = (id: number, file: File) => {
  const form = new FormData();
  form.append("file", file);
  return Effect.tryPromise({
    try: (signal) =>
      fetch(`/api/sorties/${String(id)}/photos`, {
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
