import { MaxFiles } from "@shikanime-studio/app/access/transfer";
import { Data } from "effect";

/** Why files were not sent. */
export type Problem = "tooMany" | "empty" | "tooLarge" | "full" | "failed";

/** What is known of a file before it is sent. */
type Picked = Pick<File, "name" | "size">;

interface Refusal {
  readonly reason: Problem;
  /** The file that it is about, when it is about one. */
  readonly name?: string;
}

/** Why a link can't hold these files, so that nobody tries them again. */
export function refusalOf(
  files: readonly Picked[],
  maxBytes: number,
): Refusal | null {
  if (files.length > MaxFiles) return { reason: "tooMany" };
  const empty = files.find(({ size }) => size === 0);
  if (empty) return { reason: "empty", name: empty.name };
  const total = files.reduce((sum, { size }) => sum + size, 0);
  return total > maxBytes ? { reason: "tooLarge" } : null;
}

/** One upload-flow phase. */
export type Phase = Data.TaggedEnum<{
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Idle: {};
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Uploading: {};
  Done: { readonly url: string };
  Error: Refusal;
}>;

// eslint-disable-next-line ts/no-redeclare -- Data.taggedEnum pattern: value mirrors the type
export const Phase = Data.taggedEnum<Phase>();

const phaseError = Phase.Error;

export type PhaseEvent =
  | {
      readonly _tag: "pick";
      readonly files: readonly Picked[];
      readonly maxBytes: number;
    }
  | { readonly _tag: "linkReady"; readonly url: string }
  | { readonly _tag: "fail"; readonly reason: Problem }
  | { readonly _tag: "wait" }
  | { readonly _tag: "reset" };

/** Pure phase machine: every UI event maps to the next phase. */
export function reduce(_phase: Phase, event: PhaseEvent): Phase {
  switch (event._tag) {
    case "pick": {
      const refusal = refusalOf(event.files, event.maxBytes);
      return refusal ? phaseError(refusal) : Phase.Uploading();
    }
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
