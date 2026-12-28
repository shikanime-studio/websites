import { Data } from "effect";

/** Why files were not sent. */
export type Problem = "tooLarge" | "full" | "failed";

/** One upload-flow phase. */
export type Phase = Data.TaggedEnum<{
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Idle: {};
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Uploading: {};
  Done: { readonly url: string };
  Error: { readonly reason: Problem };
}>;

// eslint-disable-next-line ts/no-redeclare -- Data.taggedEnum pattern: value mirrors the type
export const Phase = Data.taggedEnum<Phase>();

const phaseError = Phase.Error;

export type PhaseEvent =
  | { readonly _tag: "pick"; readonly size: number; readonly maxBytes: number }
  | { readonly _tag: "linkReady"; readonly url: string }
  | { readonly _tag: "fail"; readonly reason: Problem }
  | { readonly _tag: "wait" }
  | { readonly _tag: "reset" };

/** Pure phase machine: every UI event maps to the next phase. */
export function reduce(_phase: Phase, event: PhaseEvent): Phase {
  switch (event._tag) {
    case "pick":
      return event.size > event.maxBytes
        ? phaseError({ reason: "tooLarge" })
        : Phase.Uploading();
    case "linkReady":
      return Phase.Done({ url: event.url });
    case "fail":
      return phaseError({ reason: event.reason });
    // They are on the device, so others can be chosen in the meantime.
    case "wait":
    case "reset":
      return Phase.Idle();
  }
}
