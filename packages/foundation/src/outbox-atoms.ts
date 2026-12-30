import type { Context, Schema } from "effect";
import type { AsyncResult } from "effect/reactivity/AsyncResult";
import type { StudioSession } from "./auth/studio-session";
import type { ChangeFailed, ChangeLost } from "./failed-change";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { Effect, Exit, Option } from "effect";
import { getOrElse } from "effect/reactivity/AsyncResult";
import * as Atom from "effect/reactivity/Atom";
import { invalidate } from "effect/reactivity/Reactivity";
import { useEffect, useEffectEvent } from "react";
import { NotSignedIn } from "./auth/session";
import { useStudioUser } from "./auth/use-session";
import * as Outbox from "./outbox";
import { CONNECTION_TOAST } from "./toast-ids";

/** What reads the changes that wait. */
const waitingKey = "studio-changes";

/**
 * The changes of an app that can be made without a connection. Only what the
 * server can be told twice belongs here: see `Delivery`.
 */
export function studioOutbox<C, I, E, Refusal, RI, R, ER>({
  runtime,
  schema,
  deliver,
  touches,
  session,
  store = Outbox.deviceStore,
  ...delivery
}: Omit<Outbox.Delivery<C, E, Refusal, RI>, "deliver" | "whoAsks"> & {
  /** Of the app's `Client`. */
  runtime: Atom.AtomRuntime<R, ER>;
  /** A change is read with it later on, maybe by a newer build of the app. */
  schema: Schema.Codec<C, I>;
  deliver: (change: C) => Effect.Effect<unknown, E, R>;
  /** The reactivity keys of what has to be read again after a change. */
  touches: (change: C) => readonly unknown[];
  session: Pick<StudioSession, "userAtom" | "whoAsks">;
  /** Where the changes wait. */
  store?: typeof Outbox.deviceStore;
}) {
  const box = Effect.contextWith((context: Context.Context<R>) =>
    Effect.succeed(
      Outbox.make({
        store,
        schema,
        ...delivery,
        deliver: (change) => Effect.provide(deliver(change), context),
        whoAsks: session.whoAsks,
      }),
    ),
  );
  const together = { concurrent: true };
  const changed = invalidate([waitingKey]);

  const send = Effect.fnUntraced(function* (owner: string) {
    const taken = yield* (yield* box).send(owner);
    yield* invalidate([waitingKey, ...taken.flatMap(touches)]);
  });

  return {
    waitingAtom: Atom.family((owner: string) =>
      runtime
        .atom(Effect.flatMap(box, ({ list }) => list(owner)))
        .pipe(Atom.withReactivity([waitingKey])),
    ),
    performAtom: runtime.fn<C>()(
      (change, get) =>
        Effect.gen(function* () {
          // A page can be used before it knows who is there. A change that is
          // nobody's would be kept, and never sent.
          const user = yield* Effect.option(get.result(session.userAtom));
          const owner = Option.getOrNull(user)?.id;
          if (owner === undefined) {
            return yield* new NotSignedIn();
          }
          const outcome = yield* (yield* box).perform(owner, change);
          if (outcome === "sent") yield* invalidate([...touches(change)]);
          return outcome;
        }).pipe(Effect.ensuring(changed)),
      together,
    ),
    sendAtom: runtime.fn<string>()(send, together),
    dropAtom: runtime.fn<string>()(
      (id) =>
        Effect.flatMap(box, ({ drop }) => drop(id)).pipe(
          Effect.andThen(changed),
        ),
      together,
    ),
    againAtom: runtime.fn<{ owner: string; id: string }>()(
      ({ owner, id }) =>
        Effect.flatMap(box, ({ again }) => again(id)).pipe(
          Effect.andThen(send(owner)),
        ),
      together,
    ),
  };
}

/** What the components below need of an app's outbox. */
export interface StudioOutbox<C, R, E = unknown> {
  readonly waitingAtom: (
    owner: string,
  ) => Atom.Atom<AsyncResult<readonly Outbox.Waiting<C, R>[], E>>;
  readonly performAtom: Atom.AtomResultFn<
    C,
    "sent" | "waiting",
    R | ChangeFailed | ChangeLost | NotSignedIn | E
  >;
  readonly sendAtom: Atom.AtomResultFn<string, void, E>;
  readonly dropAtom: Atom.AtomResultFn<string, void, E>;
  readonly againAtom: Atom.AtomResultFn<{ owner: string; id: string }, void, E>;
}

const nobody = "";

const useOwner = () => useStudioUser()?.id ?? nobody;

/** The changes of who is signed in that the server has not taken yet. */
export function useWaiting<C, R, E>({
  waitingAtom,
}: Pick<StudioOutbox<C, R, E>, "waitingAtom">): readonly Outbox.Waiting<
  C,
  R
>[] {
  return getOrElse(useAtomValue(waitingAtom(useOwner())), () => []);
}

/**
 * Makes a change, now or as soon as it can be, and says so when it waits. It is
 * refused when nobody is signed in.
 */
export function usePerform<C, R, E>({
  performAtom,
}: Pick<StudioOutbox<C, R, E>, "performAtom">) {
  const perform = useAtomSet(performAtom, { mode: "promiseExit" });
  const words = useStudioWords();
  const toast = useToast();
  return async (change: C) => {
    const exit = await perform(change);
    if (Exit.isSuccess(exit) && exit.value === "waiting") {
      // It takes the place of the one that says there is no connection.
      toast({ body: words.changeKept, uniqueID: CONNECTION_TOAST });
    }
    return exit;
  };
}

/** How often it is tried while something waits, in milliseconds. */
const pause = 60_000;

/** Sends what waits: when the app opens, when it can again, and now and then. */
export function useSending<C, R, E>(
  outbox: Pick<StudioOutbox<C, R, E>, "sendAtom" | "waitingAtom">,
): void {
  const owner = useOwner();
  const sendFor = useAtomSet(outbox.sendAtom);
  const isWaiting = useWaiting(outbox).some(({ refusal }) => refusal === null);
  const send = useEffectEvent(() => {
    if (document.visibilityState === "visible") sendFor(owner);
  });
  useEffect(() => {
    if (owner === nobody || !isWaiting) return;
    send();
    const timer = setInterval(send, pause);
    window.addEventListener("online", send);
    document.addEventListener("visibilitychange", send);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", send);
      document.removeEventListener("visibilitychange", send);
    };
  }, [owner, isWaiting]);
}
