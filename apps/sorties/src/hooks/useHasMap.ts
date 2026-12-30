import { useAtomValue } from "@effect/atom-react";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { flagsAtom } from "../lib/atoms";
import { GOOGLE_MAPS_KEY } from "../lib/config";

/** Whether Google's map can be shown: it has a key, and was not turned off. */
export function useHasMap(): boolean {
  const flags = getOrElse(useAtomValue(flagsAtom), () => null);
  // eslint-disable-next-line dot-notation -- index signature access required by TS4111
  return GOOGLE_MAPS_KEY !== "" && (flags?.["placePin"] ?? true);
}
