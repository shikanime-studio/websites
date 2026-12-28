import type { ChangeType } from "./changes";
import { NotSignedIn } from "@shikanime-studio/app/auth/session";
import { isAway } from "@shikanime-studio/app/kept";
import {
  studioOutbox,
  usePerform,
  useWaiting,
} from "@shikanime-studio/app/outbox-atoms";
import { Effect, Match } from "effect";
import { Client } from "../rpc/client";
import { ApiError } from "../rpc/contract";
import { session } from "./auth-client";
import { Change, touchedBy } from "./changes";

const deliver = (change: ChangeType) =>
  Effect.flatMap(Client, (client) =>
    Match.valueTags(change, {
      createSortie: ({ _tag, ...asked }) => client(_tag, asked),
      changeSortieStatus: ({ _tag, ...asked }) => client(_tag, asked),
      setWindow: ({ _tag, ...asked }) => client(_tag, asked),
      joinSharedSortie: ({ _tag, ...asked }) => client(_tag, asked),
      leaveSortie: ({ _tag, ...asked }) => client(_tag, asked),
      saveMyProfile: ({ _tag, ...asked }) => client(_tag, asked),
      markNotificationRead: ({ _tag, ...asked }) => client(_tag, asked),
    }),
  );

/** The changes that wait for the server on this device. */
export const outbox = studioOutbox({
  runtime: Client.runtime,
  schema: Change,
  deliver,
  refusalOf: (error) =>
    // Who has to sign in again keeps what they did until then.
    isAway(error) || error instanceof NotSignedIn
      ? null
      : error instanceof ApiError
        ? error.message
        : error._tag,
  touches: touchedBy,
  session,
});

export const useChange = () => usePerform(outbox);

/** What waits and may still be taken, so that a page shows it as done. */
export const useChanges = (): readonly ChangeType[] =>
  useWaiting(outbox).flatMap(({ change, refusal }) =>
    refusal === null ? [change] : [],
  );
