import type { Reply } from "../model";
import type { OwnKey } from "../own-key";

/** What the providers send, for tests that play them. */

const events = (all: ReadonlyArray<object>): Response =>
  new Response(
    all
      .map(
        (data) => `data: ${JSON.stringify(data)}

`,
      )
      .join(""),
    {
      headers: { "content-type": "text/event-stream" },
    },
  );

const fromChat = ({ text, calls }: Reply, signed: string): Response => {
  const chunk = (delta: object, finish_reason: string | null = null) => ({
    ...{ id: "gen-1", object: "chat.completion.chunk", created: 1 },
    model: "some/model",
    choices: [{ index: 0, delta, finish_reason }],
  });
  return events([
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
  ]);
};

/** The reply of a model as its provider sends it, signed as Base64. */
export const sent: Readonly<
  Record<OwnKey["provider"], (reply: Reply, signed: string) => Response>
> = {
  openrouter: fromChat,
  huggingface: fromChat,
};
