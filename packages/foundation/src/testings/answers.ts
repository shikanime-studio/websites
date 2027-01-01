import { NotSignedIn } from "@shikanime-studio/sdk/session";
import { Effect } from "effect";
import * as Atom from "effect/reactivity/Atom";

/** An atom that gives the next of these each time it is read: null fails. */
export function answering(given: ReadonlyArray<string | null>) {
  let asked = 0;
  return Atom.keepAlive(
    Atom.make(
      Effect.suspend(() => {
        const answer = given[asked++] ?? null;
        return answer === null
          ? Effect.fail(new NotSignedIn())
          : Effect.succeed(answer);
      }),
    ),
  );
}
