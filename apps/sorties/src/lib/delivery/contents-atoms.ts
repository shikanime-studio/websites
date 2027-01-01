import { studioRpc } from "@shikanime-studio/sdk/rpc-client";
import { LinkRpcs, linksPath } from "@shikanime-studio/transfert-sdk/links";
import { Effect, Layer } from "effect";
import { family, setIdleTTL } from "effect/reactivity/Atom";
import { PAGE_POLICY, TRANSFERT_SITE } from "../config";

/** With the cookies of Transfert, which knows by them who gave a password. */
const asPerson: typeof fetch = (input, init) =>
  fetch(input, { ...init, credentials: "include" });

const { Client: Links } = studioRpc(
  "sorties/Links",
  LinkRpcs,
  () => asPerson,
  Layer.empty,
  `${TRANSFERT_SITE}${linksPath}`,
);

/** The files behind a link that someone sent, which Transfert keeps. */
export const contentsAtom = family((transfer: string) =>
  Links.runtime
    .atom(Effect.flatMap(Links, (links) => links("look", { id: transfer })))
    .pipe(setIdleTTL(PAGE_POLICY.answersKeptFor)),
);
