import { studioRpc } from "@shikanime-studio/sdk/rpc-client";
import { SupportRpcs } from "@shikanime-studio/support-sdk/contract";
import { createIsomorphicFn } from "@tanstack/react-start";
import { Layer } from "effect";
import { family } from "effect/reactivity/Atom";

/** Written in the app, so that its server stays out of what browsers load. */
const send = createIsomorphicFn()
  .server((): typeof fetch => async (input, init) => {
    const { handleRpc } = await import("./server");
    return handleRpc(new Request(input, init));
  })
  .client((): typeof fetch => (input, init) => fetch(input, init));

const { Client } = studioRpc("support/Rpc", SupportRpcs, send, Layer.empty);

/** What to read again once feedback is marked. */
export const FeedbackKeys = ["feedback"];

/** Not kept on the device: it is what others wrote, with their addresses. */
export const feedbackAtom = family((state: "open" | "done") =>
  Client.query("listFeedback", { state }, { reactivityKeys: FeedbackKeys }),
);

export const partAtom = Client.query("getPart", undefined);

export const markFeedbackAtom = Client.mutation("markFeedback");
