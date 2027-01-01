import { Effect } from "effect";
import { createAuth } from "./auth";

/** The sign-in a call comes from. `SignedIn` has let it through already. */
export const signIn = (headers: Readonly<Record<string, string>>) =>
  Effect.promise(() =>
    createAuth().api.getSession({
      headers: new Headers(Object.entries(headers)),
    }),
  ).pipe(
    Effect.flatMap((found) =>
      found
        ? Effect.succeed({
            userId: found.user.id,
            sessionId: found.session.id,
          })
        : Effect.die("Nobody is signed in"),
    ),
  );
