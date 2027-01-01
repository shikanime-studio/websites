import type { Redacted } from "effect";
import { Config, ConfigProvider, Duration, Effect, Schema } from "effect";

/** Something an app is told where it runs. It is read when it is needed. */
export type Setting<A> = Effect.Effect<A, Config.ConfigError>;

/** A setting that nobody may see: a log only says that there is one. */
export type Secret = Setting<Redacted.Redacted>;

/**
 * Reads settings from what holds them: `env` of a Worker, or `import.meta.env`
 * of a page. A setting that is empty is not there, and what is missing or wrong
 * is a `ConfigError` with its name.
 */
export const from = (source: object) => {
  const provider = ConfigProvider.fromUnknown(source);
  return <A>(setting: Config.Config<A>): Setting<A> =>
    Effect.provideService(setting, ConfigProvider.ConfigProvider, provider);
};

/** What an app was told makes no sense. The message has the variable's name. */
export class Mistaken extends Schema.TaggedError<Mistaken>()("Mistaken", {
  message: Schema.String,
}) {}

/**
 * Reads what an app decides for itself, such as how long it keeps something.
 * All of it has a usual value, so a failure is a mistake in what the app was
 * told, which nobody in front of a page can do anything about: a defect.
 */
export const decided = (source: object) => {
  const setting = from(source);
  return <A>(policy: Config.Config<A>): Effect.Effect<A> =>
    setting(policy).pipe(
      // A log writes the message of an error, and of a `ConfigError` its tag.
      Effect.mapError(({ message }) => new Mistaken({ message })),
      Effect.orDie,
    );
};

/** How many of something: a whole number. 0 turns off what it is a limit of. */
export const Amount = Schema.Int.check(Schema.isGreaterThanOrEqualTo(0));

/** How large or how long something is: a whole number, and never nothing. */
export const Size = Schema.Int.check(Schema.isGreaterThan(0));

/** How long something takes or lasts. It has an end, and is not over at once. */
export const Span = Schema.Duration.check(
  Schema.makeFilter(
    (span) =>
      (Duration.isFinite(span) && Duration.isPositive(span)) ||
      "Expected a time that has an end",
  ),
);

/** A part of a whole: from 0 to 1. */
export const Share = Schema.Finite.check(
  Schema.isBetween({ minimum: 0, maximum: 1 }),
);

const AmountFromText = Schema.NumberFromString.pipe(Schema.decodeTo(Amount));
const SizeFromText = Schema.NumberFromString.pipe(Schema.decodeTo(Size));
const ShareFromText = Schema.NumberFromString.pipe(Schema.decodeTo(Share));
const SpanFromText = Schema.DurationFromString.pipe(Schema.decodeTo(Span));

/** How many of something, `usual` unless the variable `name` says more. */
export const amount = (name: string, usual: number) =>
  Config.schema(AmountFromText, name).pipe(
    Config.withDefault(Amount.make(usual)),
  );

/** How large something is, `usual` unless the variable `name` says more. */
export const size = (name: string, usual: number) =>
  Config.schema(SizeFromText, name).pipe(Config.withDefault(Size.make(usual)));

/** A part of a whole, `usual` unless the variable `name` says more. */
export const share = (name: string, usual: number) =>
  Config.schema(ShareFromText, name).pipe(
    Config.withDefault(Share.make(usual)),
  );

/**
 * How long something lasts, `usual` unless the variable `name` says more. Both
 * are written as people say it: `30 days`.
 */
export const span = (name: string, usual: Duration.Input) =>
  Config.schema(SpanFromText, name).pipe(
    Config.withDefault(Span.make(Duration.fromInputUnsafe(usual))),
  );
