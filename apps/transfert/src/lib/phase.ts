import type { Access } from "@shikanime-studio/transfert-sdk/contract";
import { MaxFiles } from "@shikanime-studio/transfert-sdk/transfer";
import { Data } from "effect";
import { bytesToSend } from "./transfert";

/** Why files were not sent. */
export type Problem =
  | "tooMany"
  | "empty"
  | "tooLarge"
  | "full"
  | "studioFull"
  /** A file in Boites is not as it was when it was chosen. */
  | "changed"
  /** Transfert may not have the files in Boites any more. */
  | "notAllowed"
  | "failed";

/** What is known of a file before it is sent. */
type Picked = Pick<File, "name" | "size"> & {
  /** Of a file that is in Boites, and stays there. */
  readonly revision?: string | undefined;
};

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
  return bytesToSend(files) > maxBytes ? { reason: "tooLarge" } : null;
}

/** Where someone is on the way from files to a link. */
export type Phase = Data.TaggedEnum<{
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Idle: {};
  /** Files are chosen, and wait for who chose them to send them. */
  Chosen: {
    /** Why they can't be sent as they are, or were not the last time. */
    readonly problem: Refusal | null;
  };
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Uploading: {};
  Done: { readonly id: string; readonly access: Access };
}>;

// eslint-disable-next-line ts/no-redeclare -- Data.taggedEnum pattern: value mirrors the type
export const Phase = Data.taggedEnum<Phase>();

export type PhaseEvent =
  | {
      readonly _tag: "pick";
      /** All that are chosen now. */
      readonly files: readonly Picked[];
      readonly maxBytes: number;
    }
  | { readonly _tag: "send" }
  | {
      readonly _tag: "linkReady";
      readonly id: string;
      readonly access: Access;
    }
  | { readonly _tag: "fail"; readonly reason: Problem }
  | { readonly _tag: "wait" }
  | { readonly _tag: "reset" };

/** What is wrong with the files themselves, and stays so until they change. */
const lasting: ReadonlySet<Problem> = new Set([
  "tooMany",
  "empty",
  "tooLarge",
  "changed",
]);

export const canSend = (phase: Phase): boolean =>
  phase._tag === "Chosen" &&
  (phase.problem === null || !lasting.has(phase.problem.reason));

/** Pure phase machine: every UI event maps to the next phase. */
export function reduce(phase: Phase, event: PhaseEvent): Phase {
  switch (event._tag) {
    case "pick":
      return event.files.length === 0
        ? Phase.Idle()
        : Phase.Chosen({ problem: refusalOf(event.files, event.maxBytes) });
    case "send":
      return canSend(phase) ? Phase.Uploading() : phase;
    case "linkReady":
      return Phase.Done({ id: event.id, access: event.access });
    case "fail":
      return Phase.Chosen({ problem: { reason: event.reason } });
    // They are on the device, so others can be chosen in the meantime.
    case "wait":
    case "reset":
      return Phase.Idle();
  }
}
