import type { TokenKeys } from "./caller";
import type { UseType } from "./usage";
import { Effect, Layer } from "effect";
import { tokensOf } from "./caller";
import { NotAuthorized } from "./not-authorized";
import { answerRpc } from "./rpc-server";
import { UsageAccess, UsagePerson, UsageRpcs, usageScope } from "./usage";

export interface UsageServerOptions {
  readonly accountsSite: string;
  /** Where this app lives, which the token names. */
  readonly site: string;
  /** For the tests. An app asks Accounts for them. */
  readonly keys?: TokenKeys;
  readonly telemetry?: Layer.Layer<never>;
  /** What someone uses here, by their id in Accounts. */
  readonly usesOf: (
    subject: string,
  ) => Effect.Effect<readonly UseType[], unknown>;
}

/** What an app answers when Accounts asks how much of it someone uses. */
export function answerUsage(
  request: Request,
  { usesOf, telemetry = Layer.empty, ...tokens }: UsageServerOptions,
): Promise<Response> {
  const shown = tokensOf(tokens);
  const access = Layer.succeed(UsageAccess, (answer, { headers }) =>
    Effect.gen(function* () {
      const token = yield* Effect.promise(() => shown(new Headers(headers)));
      if (!token?.scopes.includes(usageScope))
        return yield* new NotAuthorized();
      return yield* Effect.provideService(answer, UsagePerson, {
        subject: token.subject,
      });
    }),
  );
  const handlers = UsageRpcs.toLayer({
    usage: () =>
      Effect.flatMap(UsagePerson, ({ subject }) =>
        Effect.orDie(usesOf(subject)),
      ),
  });
  return answerRpc(
    UsageRpcs,
    Layer.mergeAll(handlers, access, telemetry),
    request,
  );
}
