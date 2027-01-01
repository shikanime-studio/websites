import {
  LocalAccessSchema,
  localKeyPath,
  LocalKeyRpcs,
} from "@shikanime-studio/accounts-sdk/local-key";
import * as Copies from "@shikanime-studio/sdk/copies";
import { studioRpc } from "@shikanime-studio/sdk/rpc-client";
import { Layer } from "effect";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { family, make, refreshOnWindowFocus } from "effect/reactivity/Atom";

/** The cookies of Accounts say who is asking, as for the news. */
const send: typeof fetch = (input, init) =>
  fetch(input, { ...init, credentials: "include" });

/**
 * What Accounts says of the key that someone's programs on this computer share
 * with this page, by where Accounts is, or null while that is not known. The
 * device keeps it for when there is no connection.
 */
export const localAccessAtom = family((accountsSite: string) => {
  const { kept } = studioRpc(
    "studio/LocalKey",
    LocalKeyRpcs,
    () => send,
    Layer.empty,
    `${accountsSite}${localKeyPath}`,
  );
  const answerAtom = kept(
    Copies.device.of(["localAccess"], LocalAccessSchema),
    (client) => client("localAccess", undefined),
    // They may have signed a program in meanwhile, in another window.
  ).pipe(refreshOnWindowFocus);
  return make((get) => getOrElse(get(answerAtom), () => null));
});

/** The key alone: who uses it need not hear that it was asked for again. */
export const localKeyAtom = family((accountsSite: string) =>
  make((get) => {
    const access = get(localAccessAtom(accountsSite));
    return access?._tag === "Allowed" ? access.key : null;
  }),
);
