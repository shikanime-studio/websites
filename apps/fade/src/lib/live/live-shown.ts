import type { Gate, Panel, Running } from "@shikanime-studio/modules";
import type { Deferred } from "effect";
import { Data } from "effect";
import { family, keepAlive, make } from "effect/reactivity/Atom";

/** What there is to see of a module that runs, or that stopped. */

export type LiveState = Data.TaggedEnum<{
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Starting: {};
  Running: { readonly running: Running.Running };
  Stopped: { readonly reason: Running.Stopped["reason"] };
}>;
// eslint-disable-next-line ts/no-redeclare -- Data.taggedEnum pattern: value mirrors the type
export const LiveState = Data.taggedEnum<LiveState>();

/** What the person is asked for a module, which waits for that. */
interface Asked {
  readonly question: Gate.Question;
  readonly reply: Deferred.Deferred<Gate.Answer>;
}

/** What there is to see of a module. */
export interface LiveShown {
  readonly state: LiveState;
  readonly panel: Panel.Panel;
  /** By the key of the capability. */
  readonly answers: Gate.Answers;
  readonly asked: Asked | null;
  /** What last went wrong in its code. */
  readonly trouble: string | null;
}

export const Nothing: LiveShown = {
  ...{ state: LiveState.Starting(), panel: [], answers: new Map() },
  ...{ asked: null, trouble: null },
};

/** The assistant that has a tool of it do something now. */
interface Caller {
  /** What the assistant calls itself. Empty for the one in Ask. */
  readonly by: string;
}

export const callerAtom = family((_id: string) =>
  keepAlive(make<Caller | null>(null)),
);

export const liveShownAtom = family((_id: string) =>
  keepAlive(make<LiveShown>(Nothing)),
);
