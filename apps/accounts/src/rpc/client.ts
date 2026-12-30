import { AccountsRpcs } from "@shikanime-studio/accounts-sdk/contract";
import { studioRpc } from "@shikanime-studio/sdk/rpc-client";
import { createIsomorphicFn } from "@tanstack/react-start";
import { Layer } from "effect";

/** Written in the app, so that its server stays out of what browsers load. */
const send = createIsomorphicFn()
  .server((): typeof fetch => async (input, init) => {
    const { handleRpc } = await import("./server");
    return handleRpc(new Request(input, init));
  })
  .client((): typeof fetch => (input, init) => fetch(input, init));

export const { Client, call, run } = studioRpc(
  "accounts/Rpc",
  AccountsRpcs,
  send,
  Layer.empty,
);
