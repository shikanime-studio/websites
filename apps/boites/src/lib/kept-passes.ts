import type { Redacted } from "effect";
import type { StorePolicy } from "./policy";
import { BoxId } from "@shikanime-studio/boites-sdk/boxes";
import { Clock, Duration, Effect, Option, Schema } from "effect";
import { seal, unseal } from "./sealed";

/** Opens what an app keeps under one id, for anyone, without a sign-in. */

const Purpose = "kept-pass";

const PassText = Schema.StringFromBase64Url.pipe(
  Schema.decodeTo(
    Schema.fromJsonString(
      Schema.Struct({
        box: BoxId,
        keep: Schema.String,
        /** In milliseconds. */
        until: Schema.Int,
      }),
    ),
  ),
);
const writeText = Schema.encodeSync(PassText);
const readText = Schema.decodeUnknownOption(PassText);

export interface KeptPass {
  readonly box: string;
  /** The id that it is kept under. */
  readonly keep: string;
}

export const giveKeptPass = Effect.fnUntraced(function* (
  secret: Redacted.Redacted,
  { box, keep }: KeptPass,
  { passLasts }: Pick<StorePolicy, "passLasts">,
) {
  const lasts = Duration.toMillis(passLasts);
  const now = yield* Clock.currentTimeMillis;
  const text = writeText({ box, keep, until: now + lasts });
  return { token: yield* seal(secret, Purpose, text), lasts };
});

/** What it opens, or null when it is over or nobody here gave it. */
export const readKeptPass = Effect.fnUntraced(function* (
  secret: Redacted.Redacted,
  pass: string,
) {
  const text = yield* unseal(secret, Purpose, pass);
  if (text === null) return null;
  const now = yield* Clock.currentTimeMillis;
  return readText(text).pipe(
    Option.filter(({ until }) => until > now),
    Option.map(({ box, keep }): KeptPass => ({ box, keep })),
    Option.getOrNull,
  );
});
