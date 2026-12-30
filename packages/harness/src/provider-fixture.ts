import type { Reply } from "./model";
import type { OwnKey } from "./own-key";

/** What the providers send, for tests that play them. */

const events = (all: ReadonlyArray<object>, named: boolean): Response =>
  new Response(
    all
      .map((data) => {
        const name = named && "type" in data ? `event: ${data.type}\n` : "";
        return `${name}data: ${JSON.stringify(data)}\n\n`;
      })
      .join(""),
    { headers: { "content-type": "text/event-stream" } },
  );

const usage = { input_tokens: 1, output_tokens: 1 };

/** Thinks first, and signs that: it is wanted back as it was. */
const fromAnthropic = ({ text, calls }: Reply, signed: string): Response => {
  const blocks = [
    {
      start: { type: "thinking", thinking: "", signature: "" },
      delta: { type: "signature_delta", signature: signed },
    },
    ...(text === ""
      ? []
      : [
          {
            start: { type: "text", text: "" },
            delta: { type: "text_delta", text },
          },
        ]),
    ...calls.map(({ tool, input }) => ({
      start: {
        ...{ type: "tool_use", id: `toolu_${crypto.randomUUID().slice(0, 8)}` },
        ...{ name: tool, input: {} },
      },
      delta: { type: "input_json_delta", partial_json: JSON.stringify(input) },
    })),
  ];
  return events(
    [
      {
        type: "message_start",
        message: {
          ...{ type: "message", id: "msg_1", role: "assistant" },
          ...{ model: "claude", content: [], stop_reason: null, usage },
        },
      },
      ...blocks.flatMap(({ start, delta }, index) => [
        { type: "content_block_start", index, content_block: start },
        { type: "content_block_delta", index, delta },
        { type: "content_block_stop", index },
      ]),
      {
        type: "message_delta",
        delta: { stop_reason: calls.length > 0 ? "tool_use" : "end_turn" },
        usage,
      },
      { type: "message_stop" },
    ],
    true,
  );
};

const fromGoogle = ({ text, calls }: Reply, signed: string): Response =>
  events(
    [
      {
        responseId: "1",
        candidates: [
          {
            finishReason: "STOP",
            content: {
              role: "model",
              parts: [
                ...(text === "" ? [] : [{ text }]),
                ...calls.map(({ tool, input }) => ({
                  functionCall: {
                    ...{ id: crypto.randomUUID(), name: tool, args: input },
                  },
                  thoughtSignature: signed,
                })),
              ],
            },
          },
        ],
      },
    ],
    false,
  );

const fromOpenRouter = ({ text, calls }: Reply, signed: string): Response => {
  const chunk = (delta: object, finish_reason: string | null = null) => ({
    ...{ id: "gen-1", object: "chat.completion.chunk", created: 1 },
    model: "some/model",
    choices: [{ index: 0, delta, finish_reason }],
  });
  return events(
    [
      chunk({
        role: "assistant",
        content: "",
        reasoning_details: [
          {
            ...{ type: "reasoning.text", text: "Hm", index: 0 },
            signature: signed,
          },
        ],
      }),
      ...(text === "" ? [] : [chunk({ content: text })]),
      ...calls.map(({ tool, input }, index) =>
        chunk({
          tool_calls: [
            {
              ...{ index, id: crypto.randomUUID(), type: "function" },
              function: { name: tool, arguments: JSON.stringify(input) },
            },
          ],
        }),
      ),
      chunk({}, calls.length > 0 ? "tool_calls" : "stop"),
    ],
    false,
  );
};

/** The reply of a model as its provider sends it, signed as Base64. */
export const sent: Readonly<
  Record<OwnKey["provider"], (reply: Reply, signed: string) => Response>
> = {
  anthropic: fromAnthropic,
  google: fromGoogle,
  openrouter: fromOpenRouter,
};
