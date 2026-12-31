import type { Access } from "@shikanime-studio/transfert-sdk/contract";
import { MaxFiles } from "@shikanime-studio/transfert-sdk/transfer";
import { Data } from "effect";

/** Why files were not sent. */
export type Problem =
  | "tooMany"
  | "empty"
  | "full"
  | "studioFull"
  /** Too much for Transfert alone, which may not put it in Boites yet. */
  | "needsBoites"
  /** The same, and Boites has no room for it. */
  | "noRoom"
  /** A file in Boites is not as it was when it was chosen. */
  | "changed"
  /** Transfert may not have the files in Boites any more. */
  | "notAllowed"
  | "failed";

/** What is known of a file before it is sent. */
type Picked = Pick<File, "name" | "size">;

interface Refusal {
  readonly reason: Problem;
  /** The file that it is about, when it is about one. */
  readonly name?: string;
}

/** Why a link can't hold these files, so that nobody tries them again. */
export function refusalOf(files: readonly Picked[]): Refusal | null {
  if (files.length > MaxFiles) return { reason: "tooMany" };
  const empty = files.find(({ size }) => size === 0);
  return empty ? { reason: "empty", name: empty.name } : null;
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

/** What moves someone on. */
export type PhaseEvent = Data.TaggedEnum<{
  /** With all files that are chosen now. */
  Pick: { readonly files: readonly Picked[] };
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Send: {};
  LinkReady: { readonly id: string; readonly access: Access };
  Fail: { readonly reason: Problem };
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Wait: {};
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Reset: {};
}>;
// eslint-disable-next-line ts/no-redeclare -- Data.taggedEnum pattern: value mirrors the type
export const PhaseEvent = Data.taggedEnum<PhaseEvent>();

/** What is wrong with the files themselves, and stays so until they change. */
const lasting: ReadonlySet<Problem> = new Set(["tooMany", "empty", "changed"]);

export const canSend = (phase: Phase): boolean =>
  phase._tag === "Chosen" &&
  (phase.problem === null || !lasting.has(phase.problem.reason));

/** Every event leads to a phase, from every phase. */
export const next = (phase: Phase, event: PhaseEvent): Phase =>
  PhaseEvent.$match(event, {
    Pick: ({ files }) =>
      files.length === 0
        ? Phase.Idle()
        : Phase.Chosen({ problem: refusalOf(files) }),
    Send: () => (canSend(phase) ? Phase.Uploading() : phase),
    LinkReady: ({ id, access }) => Phase.Done({ id, access }),
    Fail: ({ reason }) => Phase.Chosen({ problem: { reason } }),
    // They are on the device, so others can be chosen in the meantime.
    Wait: () => Phase.Idle(),
    Reset: () => Phase.Idle(),
  });
