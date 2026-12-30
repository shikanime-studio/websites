import type { CannotDo } from "@shikanime-studio/mcp/answers";
import type { Effect } from "effect";
import type { AsyncResult } from "effect/reactivity/AsyncResult";
import type { Atom } from "effect/reactivity/Atom";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import { cannot } from "@shikanime-studio/mcp/answers";
import { getResult } from "effect/reactivity/AtomRegistry";

/** Reading what an app has for an assistant, and saying why it can't. */

/** What an atom has once the server said it too, and else from the device. */
export const readNow = <A, E>(
  registry: AtomRegistry,
  atom: Atom<AsyncResult<A, E>>,
): Effect.Effect<A, E> => getResult(registry, atom, { suspendOnWaiting: true });

/** Why something failed, for an assistant to tell the user or to try again. */
export const failedIn = (
  title: string,
  /** By the names of the errors that only this app has. */
  own: ReadonlyMap<string, string> = new Map(),
) => {
  const all = new Map([
    [
      "NotSignedIn",
      `The user is not signed in. Ask them to do so in ${title}.`,
    ],
    ["TooFast", "That was too much at once. Wait a minute, then try again."],
    ["NoAnswer", `The server of ${title} did not answer. Try again later.`],
    [
      "RpcClientError",
      `The server of ${title} did not answer. Try again later.`,
    ],
    ...own,
  ]);
  return ({ _tag }: { readonly _tag: string }): CannotDo =>
    cannot(all.get(_tag) ?? `${title} could not do this.`);
};
