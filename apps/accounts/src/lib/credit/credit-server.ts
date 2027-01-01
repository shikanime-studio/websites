import type { Database } from "@shikanime-studio/platform";
import type { Layer as Layers } from "effect";
import {
  CreditAccess,
  CreditClosed,
  CreditRpcs,
  CreditTaker,
} from "@shikanime-studio/accounts-sdk/credit";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { ownScopes } from "@shikanime-studio/sdk/scopes";
import { Clock, Effect, Layer } from "effect";
import { speakingApp } from "../own-name";
import { leftOf, returnCredit, takeCredit } from "./ledger";

export interface CreditServerOptions {
  readonly db: Database.Db;
  /** Whether paying is open to someone. */
  readonly isOpenTo: (person: string) => Effect.Effect<boolean>;
  /** Where its logs and traces go. */
  readonly telemetry?: Layers.Layer<never>;
}

const accessWith = ({ db }: CreditServerOptions) =>
  Layer.succeed(CreditAccess, (answer, { headers: { authorization } }) =>
    Effect.gen(function* () {
      const now = new Date(yield* Clock.currentTimeMillis);
      const app = yield* Effect.promise(() =>
        speakingApp(db, authorization, ownScopes.credit, now),
      );
      if (app === null) return yield* new NotAuthorized();
      return yield* Effect.provideService(answer, CreditTaker, { app });
    }),
  );

const handlersWith = ({ db, isOpenTo }: CreditServerOptions) => {
  const open = (person: string) =>
    Effect.flatMap(isOpenTo(person), (isOpen) =>
      isOpen ? Effect.void : Effect.fail(new CreditClosed()),
    );
  return CreditRpcs.toLayer({
    creditOf: ({ person }) =>
      open(person).pipe(
        Effect.andThen(leftOf(db, person)),
        Effect.map((leftMicros) => ({ leftMicros })),
      ),
    takeCredit: (use) =>
      Effect.gen(function* () {
        yield* open(use.person);
        const { app } = yield* CreditTaker;
        return yield* takeCredit(db, { ...use, app });
      }),
    // Also once it is closed to them: it is theirs.
    returnCredit: (use) =>
      Effect.flatMap(CreditTaker, ({ app }) =>
        returnCredit(db, { ...use, app }),
      ),
  });
};

/** One call of the server of another app, in its own name. */
export const answerCredit = (
  request: Request,
  options: CreditServerOptions,
): Promise<Response> =>
  answerRpc(
    CreditRpcs,
    Layer.mergeAll(
      handlersWith(options),
      accessWith(options),
      options.telemetry ?? Layer.empty,
    ),
    request,
  );
