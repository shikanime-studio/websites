import { studioRpc } from "@shikanime-studio/sdk/rpc-client";
import {
  feedbackPath,
  FeedbackRpcs,
} from "@shikanime-studio/support-sdk/feedback";
import { Layer } from "effect";
import { family } from "effect/reactivity/Atom";

/** Without cookies: Support only learns what someone wrote to it. */
const send: typeof fetch = (input, init) =>
  fetch(input, { ...init, credentials: "omit" });

/** What sends feedback to Support, by where Support is. */
export const sendFeedbackAt = family((supportSite: string) =>
  studioRpc(
    "studio/Feedback",
    FeedbackRpcs,
    () => send,
    Layer.empty,
    `${supportSite}${feedbackPath}`,
  ).Client.mutation("sendFeedback"),
);
