import type { OutOfCapacity } from "@shikanime-studio/std/out-of-capacity";
import type { Context, Schema } from "effect";
import type { AsyncResult } from "effect/reactivity/AsyncResult";
import type { StudioSession } from "./auth/studio-session";
import type { ChangeFailed, ChangeLost } from "./failed-change";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useLanguage, useStudioWords } from "@shikanime-studio/design/i18n";
import { NotSignedIn } from "@shikanime-studio/sdk/session";
import { capacityIn } from "@shikanime-studio/std/out-of-capacity";
import { Clock, Duration, Effect, Exit, Option, Ref } from "effect";
import { getOrElse } from "effect/reactivity/AsyncResult";
import * as Atom from "effect/reactivity/Atom";
import { invalidate } from "effect/reactivity/Reactivity";
import { useEffect, useEffectEvent } from "react";
import { useStudioUser } from "./auth/use-session";
import { capacityWords } from "./capacity-words";
import * as Outbox from "./outbox";
import { CONNECTION_TOAST } from "./toast-ids";
import { usualSending } from "./usual";

/** What reads the changes that wait. */
const waitingKey = "studio-changes";

const together = { concurrent: true };
const changed = invalidate([waitingKey]);

/**
 * Whose change it is. A page can be used before it knows who is there: a change
 * that is nobody's would be kept, and never sent.
 */
const ownerOf = Effect.fnUntraced(function* (
  get: Atom.FnContext,
  { userAtom }: Pick<StudioSession, "userAtom">,
) {
  const user = yield* Effect.option(get.result(userAtom));
  const owner = Option.getOrNull(user)?.id;
  return owner === undefined ? yield* new NotSignedIn() : owner;
});

interface OutboxOptions<C, I, E, Refusal, RI, R, ER> extends Omit<
  Outbox.Delivery<C, E, Refusal, RI>,
  "deliver" | "whoAsks"
> {
  /** Of the app's `Client`. */
  readonly runtime: Atom.AtomRuntime<R, ER>;
  /** A change is read with it later on, maybe by a newer build of the app. */
  readonly schema: Schema.Codec<C, I>;
  readonly deliver: (change: C) => Effect.Effect<unknown, E, R>;
  /** The reactivity keys of what has to be read again after a change. */
  readonly touches: (change: C) => readonly unknown[];
  readonly session: Pick<StudioSession, "userAtom" | "whoAsks">;
  /** Where the changes wait. */
  readonly store?: typeof Outbox.deviceStore;
}

/** That there was no capacity for the change sent last, or null. */
type Saturation = Ref.Ref<OutOfCapacity | null>;

/** Notes why a change was not taken, as the outbox only knows that it waits. */
const noted =
  <C, E, R>(
    saturation: Saturation,
    deliver: (change: C) => Effect.Effect<unknown, E, R>,
  ) =>
  (change: C) =>
    deliver(change).pipe(
      Effect.tap(() => Ref.set(saturation, null)),
      Effect.tapError((error) =>
        Effect.flatMap(Clock.currentTimeMillis, (now) =>
          Ref.set(saturation, capacityIn(error, now)),
        ),
      ),
    );

/** The outbox itself, which delivers with what the app's client needs. */
const boxOf = <C, I, E, Refusal, RI, R, ER>({
  deliver,
  session,
  store = Outbox.deviceStore,
  ...options
}: OutboxOptions<C, I, E, Refusal, RI, R, ER>) =>
  Effect.contextWith((context: Context.Context<R>) =>
    Effect.succeed(
      Outbox.make({
        ...options,
        store,
        deliver: (change: C) => Effect.provide(deliver(change), context),
        whoAsks: session.whoAsks,
      }),
    ),
  );

/**
 * The changes of an app that can be made without a connection. Only what the
 * server can be told twice belongs here: see `Delivery`.
 */
export function studioOutbox<C, I, E, Refusal, RI, R, ER>(
  options: OutboxOptions<C, I, E, Refusal, RI, R, ER>,
) {
  const { runtime, session, touches } = options;
  const saturation: Saturation = Ref.makeUnsafe<OutOfCapacity | null>(null);
  const box = boxOf({
    ...options,
    deliver: noted(saturation, options.deliver),
  });

  const send = Effect.fnUntraced(function* (owner: string) {
    const taken = yield* (yield* box).send(owner);
    yield* invalidate([waitingKey, ...taken.flatMap(touches)]);
  });
  const perform = Effect.fnUntraced(function* (change: C, get: Atom.FnContext) {
    const owner = yield* ownerOf(get, session);
    const outcome = yield* (yield* box).perform(owner, change);
    if (outcome === "sent") yield* invalidate([...touches(change)]);
    return outcome;
  }, Effect.ensuring(changed));
  const drop = (id: string) =>
    Effect.andThen(
      Effect.flatMap(box, (kept) => kept.drop(id)),
      changed,
    );
  const again = ({ owner, id }: { owner: string; id: string }) =>
    Effect.andThen(
      Effect.flatMap(box, (kept) => kept.again(id)),
      send(owner),
    );

  return {
    waitingAtom: Atom.family((owner: string) =>
      runtime
        .atom(Effect.flatMap(box, ({ list }) => list(owner)))
        .pipe(Atom.withReactivity([waitingKey])),
    ),
    performAtom: runtime.fn<C>()(perform, together),
    sendAtom: runtime.fn<string>()(send, together),
    dropAtom: runtime.fn<string>()(drop, together),
    againAtom: runtime.fn<{ owner: string; id: string }>()(again, together),
    saturation: Ref.get(saturation),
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
  /** That the service had no capacity for the change sent last, or null. */
  readonly saturation: Effect.Effect<OutOfCapacity | null>;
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
  saturation,
}: Pick<StudioOutbox<C, R, E>, "performAtom" | "saturation">) {
  const perform = useAtomSet(performAtom, { mode: "promiseExit" });
  const words = useStudioWords();
  const language = useLanguage();
  const toast = useToast();
  return async (change: C) => {
    const exit = await perform(change);
    if (Exit.isSuccess(exit) && exit.value === "waiting") {
      const met = await Effect.runPromise(saturation);
      const why = met === null ? [] : [capacityWords(met, language)];
      toast({
        body: [...why, words.changeKept].join(" "),
        uniqueID: CONNECTION_TOAST,
      });
    }
    return exit;
  };
}

/** Sends what waits: when the app opens, when it can again, and now and then. */
export function useSending<C, R, E>(
  outbox: Pick<StudioOutbox<C, R, E>, "sendAtom" | "waitingAtom">,
  { every = usualSending }: { readonly every?: Duration.Input } = {},
): void {
  const pause = Duration.toMillis(every);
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
  }, [owner, isWaiting, pause]);
}
