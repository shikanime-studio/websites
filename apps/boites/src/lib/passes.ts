import type { PassHolder } from "@shikanime-studio/boites-sdk/boxes";
import type { Asker } from "@shikanime-studio/foundation/limits/api-limit";
import type { Settings } from "@shikanime-studio/std";
import type { Redacted } from "effect";
import type { StorePolicy } from "./policy";
import {
  AccountsId,
  BoxId,
  MaySchema,
} from "@shikanime-studio/boites-sdk/boxes";
import { Clock, Duration, Effect, Option, Schema } from "effect";
import { seal, unseal } from "./sealed";

/**
 * A pass opens one box for whoever holds it. Boites does not keep it: it says
 * what it is for, and only this server can have signed it.
 */

const PassText = Schema.StringFromBase64Url.pipe(
  Schema.decodeTo(
    Schema.fromJsonString(
      Schema.Struct({
        app: AccountsId,
        box: BoxId,
        may: MaySchema,
        /** In milliseconds. */
        until: Schema.Int,
      }),
    ),
  ),
);
const writeText = Schema.encodeSync(PassText);
const readText = Schema.decodeUnknownOption(PassText);

const Purpose = "box-pass";
const Shown = /^Bearer pass~(\S+)$/i;

export const givePass = Effect.fnUntraced(function* (
  secret: Redacted.Redacted,
  holder: PassHolder,
  { passLasts }: Pick<StorePolicy, "passLasts">,
) {
  const lasts = Duration.toMillis(passLasts);
  const now = yield* Clock.currentTimeMillis;
  const text = writeText({ ...holder, until: now + lasts });
  const sealed = yield* seal(secret, Purpose, text);
  return { token: `pass~${sealed}`, lasts };
});

/** Its text, when this server signed it. */
const ownText = (secret: Redacted.Redacted, headers: Headers) => {
  const [, sealed] = Shown.exec(headers.get("authorization") ?? "") ?? [];
  return sealed === undefined
    ? Effect.succeed(null)
    : unseal(secret, Purpose, sealed);
};

/** What the pass in these headers allows, or null without one that works. */
export const readPass = Effect.fnUntraced(function* (
  secret: Redacted.Redacted,
  headers: Headers,
) {
  const text = yield* ownText(secret, headers);
  if (text === null) return null;
  const now = yield* Clock.currentTimeMillis;
  return readText(text).pipe(
    Option.filter(({ until }) => until > now),
    Option.map(({ app, box, may }): PassHolder => ({ app, box, may })),
    Option.getOrNull,
  );
});

/** Counts how often each pass is used. */
export const byPass =
  (secret: Settings.Secret): Asker =>
  (headers) =>
    Effect.runPromise(
      Effect.map(
        ownText(Effect.runSync(secret), headers),
        (text) => text && `pass ${text}`,
      ),
    );
