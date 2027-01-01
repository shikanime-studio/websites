import type { Model, Tool } from "@shikanime-studio/harness";
import type { Event } from "@shikanime-studio/harness/conversation";
import { Data } from "effect";

/** What was asked and answered, as the page shows it. */

/** One use of a tool, with what it was given. */
export interface Step {
  readonly id: string;
  readonly tool: string;
  readonly input: unknown;
  readonly state: "doing" | "done" | "refused";
}

/** An answer is words and steps, in the order that they came. */
export type Part = Data.TaggedEnum<{
  Words: { readonly message: string; readonly text: string };
  Step: Step;
}>;
// eslint-disable-next-line ts/no-redeclare -- Data.taggedEnum pattern: value mirrors the type
export const Part = Data.taggedEnum<Part>();

/** Why it ended. A model can also fail, for a reason of its own. */
export type Ending =
  | "done"
  /** The person pressed Stop. */
  | "stopped"
  /** The person edited the photo meanwhile. */
  | "overtaken"
  /** It wanted to go on for longer than it may. */
  | "cutShort"
  | Model.ModelFailed["reason"];

/** A photo that it edited, between these two versions. */
export interface Touched {
  readonly photo: string;
  readonly before: string;
  readonly after: string;
}

/** A picture that the person added to what they ask. */
export interface Added {
  readonly id: string;
  /** What its file is called. It is only shown here. */
  readonly name: string;
  readonly picture: Tool.Picture;
}

interface Begun {
  readonly id: string;
  readonly text: string;
  readonly added: ReadonlyArray<Added>;
  /** The photo that was on screen. */
  readonly photo: string;
  /** Which conversation it is of. Another one remembers nothing of it. */
  readonly talk: string;
  readonly parts: ReadonlyArray<Part>;
}

export type Exchange = Data.TaggedEnum<{
  Working: Begun;
  Ended: Begun & {
    readonly ending: Ending;
    readonly touched: ReadonlyArray<Touched>;
    readonly edits: "kept" | "undone";
  };
}>;
// eslint-disable-next-line ts/no-redeclare -- Data.taggedEnum pattern: value mirrors the type
export const Exchange = Data.taggedEnum<Exchange>();
export type Working = Data.TaggedEnum.Value<Exchange, "Working">;
export type Ended = Data.TaggedEnum.Value<Exchange, "Ended">;

export type Chat = ReadonlyArray<Exchange>;

/** The same chat, with its last exchange as it is now. */
export const withLast = (chat: Chat, last: Exchange): Chat => [
  ...chat.slice(0, -1),
  last,
];

export const isWorking = (chat: Chat): boolean =>
  chat.at(-1)?._tag === "Working";

type Words = Data.TaggedEnum.Value<Part, "Words">;

/** More words go on with their message, or begin the next one. */
export const withWords = (
  last: Words | undefined,
  { message, text }: Omit<Words, "_tag">,
): Words =>
  Part.Words({
    message,
    text: last?.message === message ? last.text + text : text,
  });

const isWords = Part.$is("Words");
const isStep = Part.$is("Step");

function heardWords(
  parts: ReadonlyArray<Part>,
  event: Omit<Words, "_tag">,
): ReadonlyArray<Part> {
  const last = parts.at(-1);
  const words = withWords(last && isWords(last) ? last : undefined, event);
  const isMore = last && isWords(last) && last.message === event.message;
  return [...(isMore ? parts.slice(0, -1) : parts), words];
}

/** What an answer is after one more event of the conversation. */
export function heard(
  parts: ReadonlyArray<Part>,
  event: Event,
): ReadonlyArray<Part> {
  switch (event._tag) {
    case "Said":
      return heardWords(parts, event);
    case "Called": {
      const { id, tool, input } = event;
      return [...parts, Part.Step({ id, tool, input, state: "doing" })];
    }
    case "Finished":
      return parts.map((part) =>
        isStep(part) && part.id === event.id
          ? Part.Step({
              ...{ ...part, state: event.outcome },
              input: event.input ?? part.input,
            })
          : part,
      );
    case "CutShort":
      return parts;
  }
}

/** What the steps were, without those that came to nothing. */
export const stepsOf = ({ parts }: Pick<Begun, "parts">): readonly Step[] =>
  parts.filter(isStep).filter(({ state }) => state !== "refused");

export const end = (
  { _tag, ...working }: Working,
  ending: Ending,
  touched: ReadonlyArray<Touched>,
): Ended =>
  Exchange.Ended({
    ...{ ...working, ending, touched, edits: "kept" },
    parts: working.parts.filter(
      (part) => !isStep(part) || part.state !== "doing",
    ),
  });
