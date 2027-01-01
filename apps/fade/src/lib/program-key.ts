import {
  localAccessAtom,
  localKeyAtom,
} from "@shikanime-studio/foundation/assistant/local-key";
import { make } from "effect/reactivity/Atom";
import { ACCOUNTS_SITE } from "./config";

/** What the person's own programs on this computer share with this page. */

/** Null until they let one in, which Accounts asks when it starts. */
export const programKeyAtom = localKeyAtom(ACCOUNTS_SITE);

/** Whether nobody is known, so that no program could be theirs. */
export const isNobodyAtom = make((get) => {
  const access = get(localAccessAtom(ACCOUNTS_SITE));
  return access === null || access._tag === "SignedOut";
});
