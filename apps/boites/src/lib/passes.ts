import type { PassHolder } from "@shikanime-studio/boites-sdk/boxes";
import type { Asker } from "@shikanime-studio/foundation/limits/api-limit";
import type { Settings } from "@shikanime-studio/std";
import type { Redacted } from "effect";
import { App, BoxId, MaySchema } from "@shikanime-studio/boites-sdk/boxes";
import { Signature } from "@shikanime-studio/std";
import { Clock, Effect, Option, Schema } from "effect";

/**
 * A pass opens one box for whoever holds it. Boites does not keep it: it says
 * what it is for, and only this server can have signed it.
 */

/** How long a pass works. Whoever asks for the next one is checked again. */
export const Lasts = 10 * 60_000;

const PassText = Schema.StringFromBase64Url.pipe(
  Schema.decodeTo(
    Schema.fromJsonString(
      Schema.Struct({
        app: App,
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

const signed = (text: string) => ["box-pass", text] as const;
const Shown = /^Bearer pass~([\w-]+)~([0-9a-f]+)$/i;

export const givePass = Effect.fnUntraced(function* (
  secret: Redacted.Redacted,
  holder: PassHolder,
) {
  const now = yield* Clock.currentTimeMillis;
  const text = writeText({ ...holder, until: now + Lasts });
  const signature = yield* Signature.sign(secret, signed(text));
  return { token: `pass~${text}~${signature}`, lasts: Lasts };
});

/** Its text, when this server signed it. */
const ownText = Effect.fnUntraced(function* (
  secret: Redacted.Redacted,
  headers: Headers,
) {
  const [, text, signature] =
    Shown.exec(headers.get("authorization") ?? "") ?? [];
  if (text === undefined) return null;
  const isOurs = yield* Signature.isSigned(secret, signed(text), signature);
  return isOurs ? text : null;
});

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
