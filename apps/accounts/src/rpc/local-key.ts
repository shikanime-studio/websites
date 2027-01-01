import {
  KeyAccess,
  KeyOwner,
  LocalKeyRpcs,
} from "@shikanime-studio/accounts-sdk/local-key";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { Effect, Layer } from "effect";
import { createAuth, identity } from "../lib/auth";
import { localKeyOf, personOfProgram } from "../lib/local-key";
import { authSecret } from "../lib/secrets";
import { telemetry } from "../lib/telemetry";
import { openDatabase } from "../platform";

/** Who a program speaks for. It never falls back on cookies. */
const ownerByToken = Effect.fnUntraced(function* (authorization: string) {
  // Accounts can't ask itself for its keys through its own address.
  const keys = () => createAuth().api.getJwks();
  const person = yield* Effect.orDie(personOfProgram(authorization, keys));
  return person ?? (yield* new NotAuthorized());
});

const ownerByCookies = (headers: Readonly<Record<string, string>>) =>
  Effect.promise(async () => {
    const user = await identity.userOf(new Headers(Object.entries(headers)));
    return user?.id ?? null;
  });

const access = Layer.succeed(KeyAccess, (answer, { headers }) =>
  Effect.gen(function* () {
    const { authorization } = headers;
    const person = yield* authorization === undefined
      ? ownerByCookies(headers)
      : ownerByToken(authorization);
    return yield* Effect.provideService(answer, KeyOwner, { person });
  }),
);

const handlers = LocalKeyRpcs.toLayer({
  localAccess: () =>
    Effect.gen(function* () {
      const { person } = yield* KeyOwner;
      if (person === null) return { _tag: "SignedOut" };
      const secret = yield* Effect.orDie(authSecret);
      const key = yield* localKeyOf(openDatabase(), person, secret);
      return key === null ? { _tag: "NoProgram" } : { _tag: "Allowed", key };
    }),
});

/** Gives someone's key to their programs, and to the pages of our apps. */
export const handleLocalKey = (request: Request): Promise<Response> =>
  answerRpc(LocalKeyRpcs, Layer.mergeAll(handlers, access, telemetry), request);
