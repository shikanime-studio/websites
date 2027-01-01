import type { Talk } from "@shikanime-studio/mcp";
import type { ToCompanion, ToPage } from "./messages";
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
