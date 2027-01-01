import type {
  Capability,
  Gate,
  Panel,
  Running,
} from "@shikanime-studio/modules";
import type { LiveShown } from "./live-shown";
import { Deferred, Effect } from "effect";
import { family, writable } from "effect/reactivity/Atom";
import { allowanceAtom } from "./live-modules";
import { liveShownAtom } from "./live-shown";

/** What the person does with a module: its controls, and what it may do. */

/** One that does not run gets no answer, and needs none. */
const withRunning = (
  { state }: LiveShown,
  tell: (running: Running.Running) => Effect.Effect<void>,
): void => {
  if (state._tag === "Running") Effect.runFork(tell(state.running));
};

/** Tells it what the person did in its panel. */
export const useLiveAtom = family((id: string) =>
  writable(
    () => null,
    (ctx, used: Panel.Used) =>
      withRunning(ctx.get(liveShownAtom(id)), ({ use }) => use(used)),
  ),
);

/** The answer to what is asked now. Only buttons of Fade get here. */
export const answerLiveAtom = family((id: string) =>
  writable(
    () => null,
    (ctx, answer: Gate.Answer) => {
      const { asked } = ctx.get(liveShownAtom(id));
      if (asked) Effect.runSync(Deferred.succeed(asked.reply, answer));
    },
  ),
);

/** Allows something without being asked, or takes it back at once. */
export const allowLiveAtom = family((id: string) =>
  writable(
    () => null,
    (
      ctx,
      {
        capability,
        isAllowed,
      }: {
        readonly capability: Capability.Capability;
        readonly isAllowed: boolean;
      },
    ) => {
      ctx.set(allowanceAtom, { id, capability, isAllowed });
      withRunning(ctx.get(liveShownAtom(id)), ({ gate }) =>
        gate.answer(capability, isAllowed ? "always" : "no"),
      );
    },
  ),
);
