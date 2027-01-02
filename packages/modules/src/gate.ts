import type { Capability, Leak } from "./capability";
import { Effect, Schema, Semaphore, Stream, SubscriptionRef } from "effect";
import { keyOf, leaksWith } from "./capability";

/** What a person can answer. `once` is until the module stops. */
export const Answer = Schema.Literals(["once", "always", "no"]);
export type Answer = typeof Answer.Type;

/** Why a module does not get at something. */
export class Refused extends Schema.TaggedError<Refused>()("Refused", {
  /** `undeclared` is a mistake of the module: it never said that it needs it. */
  reason: Schema.Literals(["undeclared", "no"]),
  capability: Schema.String,
}) {
  /** For a module that only passes it on. */
  override get message(): string {
    return this.reason === "no"
      ? `The person did not allow "${this.capability}"`
      : `"${this.capability}" is not in its needs`;
  }
}

/** What a person is asked. */
export interface Question {
  readonly capability: Capability;
  /** What the module could send away from now on. */
  readonly leaks: ReadonlyArray<Leak>;
}

/** What was answered so far, by the key of the capability. */
export type Answers = ReadonlyMap<string, Answer>;

/** Stands between one running module and what it needs. */
export interface Gate {
  /**
   * Runs this once it is allowed, and asks for that if nobody did. It stops
   * when the capability is taken back.
   */
  readonly use: <A, E, R>(
    capability: Capability,
    effect: Effect.Effect<A, E, R>,
  ) => Effect.Effect<A, E | Refused, R>;
  /** What a person says without being asked. `no` takes a capability back. */
  readonly answer: (
    capability: Capability,
    answer: Answer,
  ) => Effect.Effect<void>;
  /** The answers now, then again after every change. */
  readonly changes: Stream.Stream<Answers>;
}

/** What a gate starts with. */
export interface Options {
  /** All that the module says that it needs. It never gets anything else. */
  readonly needs: ReadonlyArray<Capability>;
  /** What was answered with `always` before. */
  readonly kept: ReadonlyArray<Capability>;
  /** Asks a person, and waits for as long as they take. */
  readonly ask: (question: Question) => Effect.Effect<Answer>;
}

const isAllowed = (answer: Answer | undefined): boolean =>
  answer === "once" || answer === "always";

const refused = (capability: Capability) =>
  new Refused({ reason: "no", capability: keyOf(capability) });

type Ref = SubscriptionRef.SubscriptionRef<Answers>;

const answerIn =
  (answers: Ref) =>
  (capability: Capability, answer: Answer): Effect.Effect<void> =>
    SubscriptionRef.update(answers, (before) =>
      new Map(before).set(keyOf(capability), answer),
    );

/** Fails as soon as this is not allowed any more. */
const takenBack = (answers: Ref, capability: Capability) =>
  SubscriptionRef.changes(answers).pipe(
    Stream.filter((now) => !isAllowed(now.get(keyOf(capability)))),
    Stream.runHead,
    Effect.andThen(Effect.fail(refused(capability))),
  );

/** Waits until it is allowed. Who answered once is not asked again. */
const allowed = (answers: Ref, { needs, ask }: Options) =>
  Effect.fnUntraced(function* (capability: Capability) {
    const key = keyOf(capability);
    const before = yield* SubscriptionRef.get(answers);
    const known = before.get(key);
    if (known === undefined) {
      const has = needs.filter((one) => isAllowed(before.get(keyOf(one))));
      const leaks = leaksWith(capability, has);
      const answer = yield* ask({ capability, leaks });
      yield* answerIn(answers)(capability, answer);
      if (!isAllowed(answer)) return yield* refused(capability);
    } else if (!isAllowed(known)) return yield* refused(capability);
  });

/** One for each module, for as long as that one runs. */
export const make = Effect.fn("Gate.make")(function* (options: Options) {
  const declared = new Set(options.needs.map(keyOf));
  const answers = yield* SubscriptionRef.make<Answers>(
    new Map(
      options.kept
        .map(keyOf)
        .filter((key) => declared.has(key))
        .map((key) => [key, "always"] as const),
    ),
  );
  // One question at a time. Whoever waits behind it finds its answer.
  const questions = yield* Semaphore.make(1);
  const wait = allowed(answers, options);
  const gate: Gate = {
    use: Effect.fnUntraced(function* (capability, effect) {
      const key = keyOf(capability);
      if (!declared.has(key)) {
        return yield* new Refused({ reason: "undeclared", capability: key });
      }
      yield* questions.withPermits(1)(wait(capability));
      return yield* Effect.raceFirst(effect, takenBack(answers, capability));
    }),
    answer: answerIn(answers),
    changes: SubscriptionRef.changes(answers),
  };
  return gate;
});
