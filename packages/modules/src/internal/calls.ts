import type { Duration } from "effect";
import type { Declaration } from "../declaration";
import type { Input } from "../tool";
import type { Answered, Call } from "./contract";
import {
  Deferred,
  Effect,
  Exit,
  Option,
  Queue,
  Ref,
  Schema,
  Semaphore,
  Stream,
  SubscriptionRef,
} from "effect";
import { NotDone } from "../primitives";
import { inputOf } from "../tool";

/** Why a tool of a module gave no answer. */
export class NotAnswered extends Schema.TaggedError<NotAnswered>()(
  "NotAnswered",
  {
    /**
     * `input`: it can't be called like this. `failed`: its code says so.
     * `late`: it took too long, and may still go on.
     */
    reason: Schema.Literals(["input", "failed", "late"]),
    message: Schema.String,
  },
) {}

interface Waiting {
  readonly id: number;
  readonly reply: Deferred.Deferred<Schema.Json, NotAnswered>;
  readonly hasEdited: boolean;
}

export const makeCalls = Effect.gen(function* () {
  return {
    /** Kept until the module listens. */
    queue: yield* Queue.unbounded<Call>(),
    waiting: yield* Ref.make<Waiting | null>(null),
    count: yield* Ref.make(0),
    /** How many questions wait for the person. */
    asking: yield* SubscriptionRef.make(0),
    /** One at a time, so that it is known whose edit an edit is. */
    turn: yield* Semaphore.make(1),
    /** It listens once its start is over. */
    ready: yield* Deferred.make<void>(),
  };
});
export type Calls = Effect.Success<typeof makeCalls>;

/** Counts a question for as long as the person is asked. */
export const whileAsking = <A>(
  { asking }: Calls,
  ask: Effect.Effect<A>,
): Effect.Effect<A> =>
  Effect.acquireUseRelease(
    SubscriptionRef.update(asking, (count) => count + 1),
    () => ask,
    () => SubscriptionRef.update(asking, (count) => count - 1),
  );

const tellReady = ({ ready }: Calls) => Deferred.succeed(ready, undefined);

/** What the module is asked to do, and what it answers. */
export const callHandlers = (calls: Calls) => ({
  calls: () =>
    Stream.unwrap(Effect.as(tellReady(calls), Stream.fromQueue(calls.queue))),
  answered: Effect.fnUntraced(function* ({ id, answer }: Answered) {
    const waiting = yield* Ref.get(calls.waiting);
    // One that comes too late is nobody's any more.
    if (waiting?.id !== id) return;
    yield* answer._tag === "done"
      ? Deferred.succeed(waiting.reply, answer.value)
      : Deferred.fail(
          waiting.reply,
          new NotAnswered({ reason: "failed", message: answer.message }),
        );
  }),
});

/**
 * Says which call edits, or nothing for one that did already. It is marked
 * before the edit, as another can come while that goes on.
 */
const claimEdit = ({ waiting }: Calls) =>
  Ref.modify(waiting, (now) =>
    now?.hasEdited === true
      ? [Option.none(), now]
      : [Option.some(now?.id), now && { ...now, hasEdited: true }],
  );

/** An edit that came to nothing leaves its call another one. */
const giveEditBack = ({ waiting }: Calls, id: number | undefined) =>
  Ref.update(waiting, (now) =>
    now?.id === id ? now && { ...now, hasEdited: false } : now,
  );

/** Lets a call edit once, so that it is one version to undo. */
export const editOnce = <A, E>(
  calls: Calls,
  edit: Effect.Effect<A, E>,
): Effect.Effect<A, E | NotDone> =>
  Effect.acquireUseRelease(
    claimEdit(calls),
    Option.match({
      onNone: (): Effect.Effect<A, E | NotDone> =>
        Effect.fail(
          new NotDone({
            message:
              "A tool edits once for each call: put all of it in one edit",
          }),
        ),
      onSome: (): Effect.Effect<A, E | NotDone> => edit,
    }),
    (claimed, exit) =>
      Exit.isFailure(exit) && Option.isSome(claimed)
        ? giveEditBack(calls, claimed.value)
        : Effect.void,
  );

/** Fails after this long. Time in which the person is asked doesn't count. */
const late = ({ asking }: Calls, within: Duration.Input) =>
  SubscriptionRef.changes(asking).pipe(
    Stream.switchMap((count) =>
      count > 0 ? Stream.never : Stream.fromEffect(Effect.sleep(within)),
    ),
    Stream.runHead,
    Effect.andThen(
      Effect.fail(
        new NotAnswered({ reason: "late", message: "It took too long" }),
      ),
    ),
  );

const readInput = Effect.fnUntraced(function* (
  { tools = [] }: Declaration,
  name: string,
  input: unknown,
): Effect.fn.Return<Input, NotAnswered> {
  const tool = tools.find((one) => one.name === name);
  if (!tool) {
    const message = `It has no tool called ${name}`;
    return yield* new NotAnswered({ reason: "input", message });
  }
  return yield* Effect.mapError(
    Schema.decodeUnknownEffect(inputOf(tool))(input, {
      onExcessProperty: "error",
    }),
    ({ message }) => new NotAnswered({ reason: "input", message }),
  );
});

/** Has the module do what one of its tools is for. */
export const callIn = (
  calls: Calls,
  declaration: Declaration,
  within: Duration.Input,
) =>
  Effect.fnUntraced(function* (tool: string, given: unknown) {
    const input = yield* readInput(declaration, tool, given);
    const reply = yield* Deferred.make<Schema.Json, NotAnswered>();
    const asked = Effect.gen(function* () {
      const id = yield* Ref.updateAndGet(calls.count, (count) => count + 1);
      yield* Ref.set(calls.waiting, { id, reply, hasEdited: false });
      yield* Queue.offer(calls.queue, { id, tool, input });
      return yield* Effect.raceFirst(
        Deferred.await(reply),
        late(calls, within),
      );
    });
    return yield* calls.turn.withPermits(1)(
      Effect.ensuring(asked, Ref.set(calls.waiting, null)),
    );
  });
