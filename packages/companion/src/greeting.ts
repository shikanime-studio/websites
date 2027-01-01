import type { Talk } from "@shikanime-studio/mcp";
import type { Found, ToCompanion, ToPage } from "./messages";
import { isProven, makeNonce, prove } from "@shikanime-studio/mcp";
import { Effect, Schema } from "effect";
import { CompanionVersion } from "./messages";

/**
 * Both prove that they know the secret, and neither says it. So a program that
 * took the port learns nothing, and neither does a page that only found it.
 */

/** Why a companion that was reached, or wasn't, does not go on. */
export class TurnedAway extends Schema.TaggedError<TurnedAway>()("TurnedAway", {
  reason: Schema.Literals(["wrongSecret", "otherVersion"]),
}) {}

interface Welcome {
  readonly secret: string;
  readonly assistants: ReadonlyArray<Found>;
}

/** The companion's half. False when the page does not know the secret. */
export const welcome = Effect.fnUntraced(function* (
  { receive, send }: Talk<ToCompanion, ToPage>,
  { secret, assistants }: Welcome,
) {
  const bridge = yield* makeNonce;
  yield* send({ _tag: "hello", version: CompanionVersion, nonce: bridge });
  const first = yield* receive;
  if (first._tag !== "prove") return false;
  const nonces = { bridge, page: first.nonce };
  if (!(yield* isProven(secret, "page", nonces, first.proof))) {
    yield* send({ _tag: "refused" });
    return false;
  }
  const proof = yield* prove(secret, "bridge", nonces);
  yield* send({ _tag: "welcome", proof, assistants });
  return true;
});

/** The page's half, which hears what assistants there are. */
export const introduce = Effect.fnUntraced(function* (
  { receive, send }: Talk<ToPage, ToCompanion>,
  secret: string,
) {
  const hello = yield* receive;
  if (hello._tag !== "hello" || hello.version !== CompanionVersion) {
    return yield* new TurnedAway({ reason: "otherVersion" });
  }
  const nonces = { bridge: hello.nonce, page: yield* makeNonce };
  const proof = yield* prove(secret, "page", nonces);
  yield* send({ _tag: "prove", nonce: nonces.page, proof });
  const answer = yield* receive;
  if (
    answer._tag !== "welcome" ||
    !(yield* isProven(secret, "bridge", nonces, answer.proof))
  ) {
    return yield* new TurnedAway({ reason: "wrongSecret" });
  }
  return answer.assistants;
});
