import type { Look } from "../../lib/edits/edits-atoms";
import { useAtomSet } from "@effect/atom-react";
import { lookAtom } from "../../lib/edits/edits-atoms";
import { useRest } from "../useRest";

/** Shows on the photo what a small picture is of, while a mouse rests on it. */
export function useLook(look: Look) {
  const show = useAtomSet(lookAtom);
  return useRest(
    () => show(look),
    () => show(null),
  ).handlers;
}
