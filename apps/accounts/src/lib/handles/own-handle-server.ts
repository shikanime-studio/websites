import type { Database } from "@shikanime-studio/platform";
import type { SignedIn } from "@shikanime-studio/sdk/session";
import {
  OwnHandleRpcs,
  SomeoneElse,
} from "@shikanime-studio/accounts-sdk/own-handle";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { CurrentUser } from "@shikanime-studio/sdk/session";
import { Effect, Layer } from "effect";
import { chooseHandle } from "./handles";

export interface OwnHandleOptions {
  readonly db: () => Database.Db;
  /** Who the cookies say it is. */
  readonly identity: Layer.Layer<SignedIn>;
  /** Where its logs and traces go. */
  readonly telemetry?: Layer.Layer<never>;
}

/** One call of a page of the studio, for who is signed in to Accounts. */
export const answerOwnHandle = (
  request: Request,
  { db, identity, telemetry = Layer.empty }: OwnHandleOptions,
): Promise<Response> =>
  answerRpc(
    OwnHandleRpcs,
    Layer.mergeAll(
      OwnHandleRpcs.toLayer({
        chooseHandle: ({ handle, email: expected }) =>
          Effect.gen(function* () {
            const { id, email } = yield* CurrentUser;
            if (email.toLowerCase() !== expected.toLowerCase()) {
              return yield* new SomeoneElse({ email });
            }
            yield* chooseHandle(db(), id, handle);
          }),
      }),
      identity,
      telemetry,
    ),
    request,
  );
