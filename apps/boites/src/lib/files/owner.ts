import { Denied, Unavailable } from "@shikanime-studio/vfs";
import { Effect } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as Atom from "effect/reactivity/Atom";
import { session } from "../auth-client";

/** Who is signed in, `null` for nobody, or why that is not known. */
type Owner = string | null | "asking" | "away";

/** It stays the same while the server confirms it. */
const ownerAtom = Atom.make((get): Owner => {
  const user = get(session.userAtom);
  if (AsyncResult.isInitial(user)) return "asking";
  return AsyncResult.isFailure(user) ? "away" : (user.value?.id ?? null);
});

/** Whose files a page asks for, once that is known. */
export const ownerOf = (
  get: Pick<Atom.AtomContext, "result"> & ((atom: typeof ownerAtom) => Owner),
): Effect.Effect<string, Denied | Unavailable> => {
  const owner = get(ownerAtom);
  if (owner === "asking") return Effect.never;
  if (owner === null) return Effect.fail(new Denied());
  return owner === "away"
    ? Effect.fail(new Unavailable({ message: "Nobody is known here" }))
    : Effect.succeed(owner);
};
