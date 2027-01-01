import type { AgentMessage } from "@earendil-works/pi-agent-core";
import type { AssistantMessage } from "@earendil-works/pi-ai";
import type { Thinker } from "../thinker";
import { normalizeContext } from "@earendil-works/pi-ai";
import { Effect, Option } from "effect";

/**
 * Makes a long conversation short. Everything said so far is sent again with each
 * request, and is paid for each time. So a model sums it up once, and goes on from
 * that. It happens between two asks only, as providers check that what a model
 * thought during an ask comes back to them unchanged.
 */

const Request = [
  "Pause here, and use no tool. Sum up this conversation for yourself, since it is all that you will have of it:",
  "what the person wanted and how they like it, what was done to which photo with the exact ids and values, what didn't work, and what is still open.",
  "Leave out what no longer matters. Write only the summary.",
].join(" ");

const Before = "Your own summary of the conversation so far:";

/** How many signs make one token, about. */
const SignsPerToken = 4;
/** What one picture takes, about. */
const TokensPerPicture = 1000;

/** Roughly what some messages take, for a provider that doesn't tell. */
const guessed = (messages: ReadonlyArray<AgentMessage>): number => {
  let pictures = 0;
  const written = JSON.stringify(messages, (key, value: unknown) => {
    if (key !== "data" || typeof value !== "string") return value;
    pictures += 1;
    return "";
  });
  return written.length / SignsPerToken + pictures * TokensPerPicture;
};

/** How many tokens the conversation takes by now. */
export const roomOf = (messages: ReadonlyArray<AgentMessage>): number => {
  const last = messages.filter(({ role }) => role === "assistant").at(-1);
  const told = last?.role === "assistant" ? last.usage.totalTokens : 0;
  return told > 0 ? told : guessed(messages);
};

const textOf = ({ content, stopReason }: AssistantMessage) =>
  stopReason === "stop"
    ? content
        .flatMap((part) => (part.type === "text" ? [part.text] : []))
        .join("")
        .trim()
    : "";

/** The summary, or nothing when the model gave none. */
export const sumUp = Effect.fnUntraced(
  function* (
    { info, streamFn }: Pick<Thinker, "info" | "streamFn">,
    messages: ReadonlyArray<AgentMessage>,
    signal: AbortSignal,
  ) {
    const asked = { role: "user" as const, content: Request };
    // At the end, so that the provider still knows all that is before it.
    const context = normalizeContext({
      messages: [...messages, { ...asked, timestamp: Date.now() }],
    });
    const stream = yield* Effect.tryPromise(() =>
      Promise.resolve(streamFn(info, context, { signal })),
    );
    const text = textOf(yield* Effect.tryPromise(() => stream.result()));
    return text === ""
      ? Option.none<string>()
      : Option.some(`${Before}\n${text}`);
  },
  // The conversation goes on as it was, only longer.
  Effect.orElseSucceed(() => Option.none<string>()),
);
