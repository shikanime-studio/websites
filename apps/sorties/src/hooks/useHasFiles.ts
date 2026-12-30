import { useAtomValue } from "@effect/atom-react";
import { getOrElse, initial } from "effect/reactivity/AsyncResult";
import { make } from "effect/reactivity/Atom";
import { deliveriesAtom } from "../lib/atoms";

const nothingAtom = make(initial());

/**
 * Whether a sortie has files to open. The server tells only who is on it, so
 * for anyone else there is nothing to ask.
 */
export function useHasFiles(token: string, isOnIt: boolean): boolean {
  const sent = getOrElse(
    useAtomValue(isOnIt ? deliveriesAtom(token) : nothingAtom),
    () => null,
  );
  return (
    sent !== null &&
    (sent.project !== null || sent.deliveries.some(({ isReady }) => isReady))
  );
}
