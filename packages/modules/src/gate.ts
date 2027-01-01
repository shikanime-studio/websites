import type { Leak, Permission } from "./permission";
import { Effect, Schema, Semaphore, Stream, SubscriptionRef } from "effect";
import { keyOf, leaksWith } from "./permission";

/** What a person can answer. `once` is until the module stops. */
export const Answer = Schema.Literals(["once", "always", "no"]);
export type Answer = typeof Answer.Type;

/** Why a module does not get at something. */
export class Refused extends Schema.TaggedError<Refused>()("Refused", {
  /** `undeclared` is a mistake of the module: it never said that it needs it. */
  reason: Schema.Literals(["undeclared", "no"]),
  permission: Schema.String,
}) {}

/** What a person is asked. */
export interface Question {
  readonly permission: Permission;
  /** What the module could send away from now on. */
  readonly leaks: ReadonlyArray<Leak>;
}

/** What was answered so far, by the key of the permission. */
export type Answers = ReadonlyMap<string, Answer>;

/** Stands between one running module and what it needs. */
export interface Gate {
  /**
   * Runs this once it is allowed, and asks for that if nobody did. It stops
   * when the permission is taken back.
   */
  readonly use: <A, E, R>(
    permission: Permission,
    effect: Effect.Effect<A, E, R>,
  ) => Effect.Effect<A, E | Refused, R>;
  /** What a person says without being asked. `no` takes a permission back. */
  readonly answer: (
    permission: Permission,
    answer: Answer,
  ) => Effect.Effect<void>;
  /** The answers now, then again after every change. */
  readonly changes: Stream.Stream<Answers>;
}

/** What a gate starts with. */
export interface Options {
  /** All that the module says that it needs. It never gets anything else. */
  readonly needs: ReadonlyArray<Permission>;
  /** What was answered with `always` before. */
  readonly kept: ReadonlyArray<Permission>;
  /** Asks a person, and waits for as long as they take. */
  readonly ask: (question: Question) => Effect.Effect<Answer>;
}

const isAllowed = (answer: Answer | undefined): boolean =>
  answer === "once" || answer === "always";

const refused = (permission: Permission) =>
  new Refused({ reason: "no", permission: keyOf(permission) });

type Ref = SubscriptionRef.SubscriptionRef<Answers>;

const answerIn =
  (answers: Ref) =>
  (permission: Permission, answer: Answer): Effect.Effect<void> =>
    SubscriptionRef.update(answers, (before) =>
      new Map(before).set(keyOf(permission), answer),
    );

/** Fails as soon as this is not allowed any more. */
const takenBack = (answers: Ref, permission: Permission) =>
  SubscriptionRef.changes(answers).pipe(
    Stream.filter((now) => !isAllowed(now.get(keyOf(permission)))),
    Stream.runHead,
    Effect.andThen(Effect.fail(refused(permission))),
  );

/** Waits until it is allowed. Who answered once is not asked again. */
const allowed = (answers: Ref, { needs, ask }: Options) =>
  Effect.fnUntraced(function* (permission: Permission) {
    const key = keyOf(permission);
    const before = yield* SubscriptionRef.get(answers);
    const known = before.get(key);
    if (known === undefined) {
      const has = needs.filter((one) => isAllowed(before.get(keyOf(one))));
      const leaks = leaksWith(permission, has);
      const answer = yield* ask({ permission, leaks });
      yield* answerIn(answers)(permission, answer);
      if (!isAllowed(answer)) return yield* refused(permission);
    } else if (!isAllowed(known)) return yield* refused(permission);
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
    use: Effect.fnUntraced(function* (permission, effect) {
      const key = keyOf(permission);
      if (!declared.has(key)) {
        return yield* new Refused({ reason: "undeclared", permission: key });
      }
      yield* questions.withPermits(1)(wait(permission));
      return yield* Effect.raceFirst(effect, takenBack(answers, permission));
    }),
    answer: answerIn(answers),
    changes: SubscriptionRef.changes(answers),
  };
  return gate;
});
