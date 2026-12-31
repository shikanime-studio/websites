import {
  IntroductionRpcs,
  introductionScope,
} from "@shikanime-studio/accounts-sdk/introduction";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { CurrentUser } from "@shikanime-studio/sdk/session";
import { siteOf } from "@shikanime-studio/sdk/site";
import { Clock, Duration, Effect, Layer } from "effect";
import { createAuth, identity } from "../lib/auth";
import { decided } from "../lib/decided";
import { tokenPolicy } from "../lib/policy";
import { telemetry } from "../lib/telemetry";
import { allowAppFor } from "./handlers";

const handlers = IntroductionRpcs.toLayer({
  introduce: ({ to }) =>
    Effect.gen(function* () {
      const { id, name, email } = yield* CurrentUser;
      const { introductionHoldsFor } = yield* decided(tokenPolicy);
      const now = Math.floor((yield* Clock.currentTimeMillis) / 1000);
      // It learns who they are, so they find it in their list, and can take it
      // back there.
      yield* Effect.promise(() => allowAppFor(to, id));
      const { token } = yield* Effect.promise(() =>
        createAuth().api.signJWT({
          body: {
            payload: {
              ...{ sub: id, name, email },
              aud: siteOf(to),
              client_id: "accounts",
              scope: introductionScope,
              iat: now,
              exp: now + Duration.toSeconds(introductionHoldsFor),
            },
          },
        }),
      );
      return { token, email };
    }),
});

/** Answers the page of any app, for who is signed in to Accounts. */
export const handleIntroduction = (request: Request): Promise<Response> =>
  answerRpc(
    IntroductionRpcs,
    Layer.mergeAll(handlers, identity.layer, telemetry),
    request,
  );
