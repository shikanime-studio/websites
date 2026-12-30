import type { Model } from "@shikanime-studio/harness";
import type { Event } from "@shikanime-studio/harness/conversation";
import { Schema } from "effect";
import { Sliders } from "./ask-tools";

/** An ask from its first word to its end, as the page shows it. */

/** One use of a tool: a module, and where its sliders were put. */
export interface Step {
  readonly id: string;
  readonly tool: string;
  readonly sliders: typeof Sliders.Type;
  readonly state: "doing" | "done" | "refused";
}

/** Why it ended. A model can also fail, for a reason of its own. */
export type Ending =
  | "done"
  /** The person pressed Stop, or left the photo. */
  | "stopped"
  /** The person edited the photo meanwhile. */
  | "overtaken"
  /** It wanted to go on for longer than it may. */
  | "cutShort"
  | Model.ModelFailed["reason"];

interface Begun {
  /** What the edits of its photo are kept under. */
  readonly key: string;
  /** The version to go back to. */
  readonly before: string;
  readonly steps: ReadonlyArray<Step>;
  readonly said: string;
}

export type Asked =
  | { readonly _tag: "None" }
  | (Begun & { readonly _tag: "Working" })
  | (Begun & {
      readonly _tag: "Ended";
      readonly ending: Ending;
      /** The version that it left. */
      readonly after: string;
    });
export type Working = Extract<Asked, { _tag: "Working" }>;

export const NoAsk: Asked = { _tag: "None" };

export const begin = (key: string, before: string): Working => ({
  ...{ _tag: "Working", key, before, steps: [], said: "" },
});

const isSliders = Schema.is(Sliders);

/** What it is after one more event of the conversation. */
export function heard(asked: Working, event: Event): Working {
  switch (event._tag) {
    case "Said":
      return { ...asked, said: event.text };
    case "Called": {
      const { id, tool, input } = event;
      const sliders = isSliders(input) ? input : {};
      const step: Step = { id, tool, sliders, state: "doing" };
      return { ...asked, steps: [...asked.steps, step] };
    }
    case "Finished":
      return {
        ...asked,
        steps: asked.steps.map((step) =>
          step.id === event.id
            ? {
                ...{ ...step, state: event.outcome },
                sliders: isSliders(event.input) ? event.input : step.sliders,
              }
            : step,
        ),
      };
    case "CutShort":
      return asked;
  }
}

export const end = (asked: Working, ending: Ending, after: string): Asked => ({
  ...{ ...asked, _tag: "Ended", ending, after },
  // What was still being done did not come to anything.
  steps: asked.steps.filter(({ state }) => state !== "doing"),
});
