import { Effect } from "effect";
import * as Atom from "effect/reactivity/Atom";
import { authClient } from "./auth-client";

/** Who is signed in, or null. */
export const sessionAtom = Atom.make(
  Effect.promise(() => authClient.getSession()).pipe(
    Effect.map(({ data }) => data?.user ?? null),
  ),
);
