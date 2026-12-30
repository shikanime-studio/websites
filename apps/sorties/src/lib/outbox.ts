import type { NotSignedIn } from "@shikanime-studio/app/auth/session";
import type { Context } from "effect";
import type { RpcClientError } from "effect/rpc/RpcClientError";
import type { ChangeType } from "./changes";
import {
  studioOutbox,
  usePerform,
  useWaiting,
} from "@shikanime-studio/app/outbox-atoms";
import { Effect, Match, Schema } from "effect";
import { Client } from "../rpc/client";
import {
  AlreadyAnswered,
  HandleTaken,
  NoPhotographer,
  NotAllowed,
  NotTakingRequests,
  SortieNotFound,
  Unfit,
} from "../rpc/contract";
import { session } from "./auth-client";
import { Change, touchedBy } from "./changes";

/** What the server answers to a change that it will not have. */
const Refusal = Schema.Union([
  AlreadyAnswered,
  HandleTaken,
  NoPhotographer,
  NotAllowed,
  NotTakingRequests,
  SortieNotFound,
  Unfit,
]);

/**
 * What means that it has to be sent again: who has to sign in keeps what they
 * did until then.
 */
type Unanswered = RpcClientError | NotSignedIn;

const deliver = (
  change: ChangeType,
): Effect.Effect<
  unknown,
  typeof Refusal.Type | Unanswered,
  Context.Service.Identifier<typeof Client>
> =>
  Effect.flatMap(Client, (client) =>
    Match.valueTags(change, {
      createSortie: ({ _tag, ...asked }) => client(_tag, asked),
      changeSortieStatus: ({ _tag, ...asked }) => client(_tag, asked),
      setWindow: ({ _tag, ...asked }) => client(_tag, asked),
      joinSharedSortie: ({ _tag, ...asked }) => client(_tag, asked),
      leaveSortie: ({ _tag, ...asked }) => client(_tag, asked),
      saveMyProfile: ({ _tag, ...asked }) => client(_tag, asked),
    }),
  );

/** The changes that wait for the server on this device. */
export const outbox = studioOutbox({
  runtime: Client.runtime,
  schema: Change,
  deliver,
  refusal: Refusal,
  touches: touchedBy,
  session,
});

export const useChange = () => usePerform(outbox);

/** What waits and may still be taken, so that a page shows it as done. */
export const useChanges = (): readonly ChangeType[] =>
  useWaiting(outbox).flatMap(({ change, refusal }) =>
    refusal === null ? [change] : [],
  );
