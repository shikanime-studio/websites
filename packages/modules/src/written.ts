import type { Declaration } from "./declaration";
import type { Block, Used } from "./panel";
import type {
  Facts,
  Incoming,
  Kept,
  Outgoing,
  Pixels,
  Settings,
} from "./primitives";
import type { Input, Tool } from "./tool";
import { Option } from "effect";
import { fromKey } from "./capability";

/** How a module is written. All of it is plain JavaScript. */

type Maybe<A> = A | Promise<A>;

/** What a panel is written with. A control says what happens with it. */
export type Part =
  | { readonly text: string }
  | {
      readonly button: string;
      /** A capability that it is of no use without, such as "look". */
      readonly needs?: string;
      readonly press: () => Maybe<unknown>;
    }
  | {
      readonly slider: string;
      readonly min: number;
      readonly max: number;
      readonly value: number;
      readonly move: (value: number) => Maybe<unknown>;
    };

/** What a module works with. Each of these waits until it is allowed. */
export interface Tools {
  readonly look: () => Promise<Pixels>;
  readonly know: () => Promise<Facts>;
  readonly edit: (settings: Settings) => Promise<void>;
  readonly send: (outgoing: Outgoing) => Promise<Incoming>;
  /** These are always allowed. */
  readonly show: (parts: ReadonlyArray<Part>) => Promise<void>;
  readonly kept: () => Promise<Kept>;
  readonly keep: (kept: Kept) => Promise<void>;
}

/** What an assistant can have it do, and how. */
export interface WrittenTool extends Omit<Tool, "takes"> {
  /** Nothing when left out. */
  readonly takes?: Tool["takes"];
  /** What it gives back is told to the assistant. */
  readonly run: (tools: Tools, input: Input) => Maybe<unknown>;
}

/** What a module gives to `define`. */
export interface Written {
  readonly id: string;
  readonly label: string;
  readonly hint?: string;
  /** How to go about it, for its page in the guide: a paragraph a line. */
  readonly guide?: string;
  /** Such as "look", or "network:api.example.com". */
  readonly needs?: ReadonlyArray<string>;
  /** What it starts with. One that only has tools can go without. */
  readonly start?: (tools: Tools) => Maybe<unknown>;
  readonly tools?: ReadonlyArray<WrittenTool>;
}

/** What the app is told of it. The app checks the rest. */
export const declarationOf = ({
  id,
  label,
  hint,
  guide,
  needs = [],
  tools = [],
}: Written): Declaration => ({
  id,
  label,
  ...(hint !== undefined && { hint }),
  ...(guide !== undefined && { guide }),
  needs: needs.map((key) =>
    Option.getOrThrowWith(
      fromKey(key),
      () => new Error(`There is nothing called "${key}" to need`),
    ),
  ),
  ...(tools.length > 0 && {
    tools: tools.map(({ name, hint, takes = {} }) => ({ name, hint, takes })),
  }),
});

/** What to do with what a person did, by the id of the control. */
export type Uses = ReadonlyMap<string, (used: Used) => Maybe<unknown>>;

/** What to show, and what its controls do. */
export interface Shown {
  readonly panel: ReadonlyArray<Block>;
  readonly uses: Uses;
}

const blockOf = (part: Part, id: string): Block => {
  if ("text" in part) return { _tag: "text", words: part.text };
  if ("button" in part) {
    const { button: label, needs } = part;
    return { _tag: "button", id, label, ...(needs !== undefined && { needs }) };
  }
  const { slider: label, min, max, value } = part;
  return { _tag: "slider", id, label, min, max, value };
};

const useOf =
  (part: Part) =>
  (used: Used): Maybe<unknown> => {
    if (used._tag === "pressed") return "press" in part && part.press();
    return "move" in part && part.move(used.value);
  };

/** A control keeps its id for as long as it stays at its place. */
export const shownFrom = (parts: ReadonlyArray<Part>): Shown => {
  const named = parts.map((part, at) => ({ id: `c${at}`, part }));
  return {
    panel: named.map(({ id, part }) => blockOf(part, id)),
    uses: new Map(named.map(({ id, part }) => [id, useOf(part)] as const)),
  };
};
