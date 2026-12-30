import type { Message, Turn } from "../model";
import type { Description } from "../tool";
import { Option, Schema } from "effect";

/**
 * Calling tools for a model that only knows how to write: the tools are told in
 * its instructions, and its answer is held to a JSON Schema.
 */

/** As many as a small model keeps in mind at once. */
export const MostCalls = 4;

export interface Prompt {
  readonly role: "system" | "user" | "assistant";
  readonly content: string;
}

/** The part of a JSON Schema that is worth saying in few words. */
const Numbers = Schema.Struct({
  properties: Schema.Record(
    Schema.String,
    Schema.Struct({
      type: Schema.Literals(["number", "integer"]),
      minimum: Schema.Finite,
      maximum: Schema.Finite,
      description: Schema.optionalKey(Schema.String),
    }),
  ),
});
const readNumbers = Schema.decodeUnknownOption(Numbers);

/** A schema of sliders is said in a few words, as a small model forgets. */
const inputOf = ({ inputSchema }: Description): string =>
  Option.match(readNumbers(inputSchema), {
    onNone: () => JSON.stringify(inputSchema),
    onSome: ({ properties }) =>
      Object.entries(properties)
        .map(
          ([name, { type, minimum, maximum, description }]) =>
            `${name} ${type === "integer" ? "whole " : ""}${minimum}..${maximum}${description === undefined ? "" : ` (${description})`}`,
        )
        .join(", "),
  });

const Format = `Answer with JSON: {"calls": [{"tool": name, "input": {…}}], "say": text}. Put the tools to use in "calls". You are told what came of them, and can go on. When nothing is left to do, leave "calls" empty and say in "say" what you did, in one short sentence.`;

const systemOf = ({ instructions, tools }: Turn): string =>
  [
    instructions,
    Format,
    "Tools:",
    ...tools.map(
      (tool) => `- ${tool.name}: ${tool.description} Input: ${inputOf(tool)}`,
    ),
  ].join("\n");

const promptOf = (message: Message): Prompt => {
  switch (message._tag) {
    case "Asked":
      return { role: "user", content: message.text };
    case "Replied":
      return {
        role: "assistant",
        content: JSON.stringify({ calls: message.calls, say: message.text }),
      };
    case "Answered":
      return {
        role: "user",
        content: `${message.tool} ${message.outcome === "done" ? "answers" : "refused"}: ${message.text}`,
      };
  }
};

/** What to say first, and what then waits for an answer. */
export function promptsOf(turn: Turn): {
  readonly before: ReadonlyArray<Prompt>;
  readonly last: string;
} {
  const prompts: Array<Prompt> = [];
  for (const prompt of turn.messages.map(promptOf)) {
    const previous = prompts.at(-1);
    // Several tools answer one reply, and are one message to the model.
    if (previous?.role === "user" && prompt.role === "user") {
      const content = `${previous.content}\n${prompt.content}`;
      prompts.splice(-1, 1, { role: "user", content });
    } else {
      prompts.push(prompt);
    }
  }
  const last = prompts.at(-1)?.role === "user" ? prompts.pop() : undefined;
  return {
    before: [{ role: "system", content: systemOf(turn) }, ...prompts],
    last: last?.content ?? "Go on.",
  };
}

/** What the answer has to look like, tool by tool. */
export const constraintOf = (tools: ReadonlyArray<Description>): object => ({
  type: "object",
  properties: {
    calls: {
      type: "array",
      maxItems: tools.length === 0 ? 0 : MostCalls,
      ...(tools.length > 0 && {
        items: {
          anyOf: tools.map(({ name, inputSchema }) => ({
            type: "object",
            properties: {
              tool: { type: "string", enum: [name] },
              input: inputSchema,
            },
            required: ["tool", "input"],
            additionalProperties: false,
          })),
        },
      }),
    },
    say: { type: "string" },
  },
  required: ["calls", "say"],
  additionalProperties: false,
});
